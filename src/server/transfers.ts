"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { stockTransferSchema } from "@/lib/validation";

export type TransferFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** Per-item shortfall lines, shown under the main error message. */
  details?: string[];
  fieldErrors?: Record<string, string[]>;
  transferId?: number;
};

/** Thrown inside the transaction to trigger a rollback with a readable reason. */
class TransferError extends Error {
  details: string[];

  constructor(message: string, details: string[] = []) {
    super(message);
    this.name = "TransferError";
    this.details = details;
  }
}

function collectFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }

  return fieldErrors;
}

export async function createStockTransfer(
  _prevState: TransferFormState,
  formData: FormData,
): Promise<TransferFormState> {
  // The dynamic line items arrive as parallel arrays of form fields.
  const productIds = formData.getAll("productId");
  const quantities = formData.getAll("quantity");

  const parsed = stockTransferSchema.safeParse({
    sourceWarehouseId: formData.get("sourceWarehouseId"),
    targetWarehouseId: formData.get("targetWarehouseId"),
    items: productIds.map((productId, index) => ({
      productId,
      quantity: quantities[index],
    })),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { sourceWarehouseId, targetWarehouseId, items } = parsed.data;

  try {
    const transfer = await prisma.$transaction(async (tx) => {
      // --- Guard: both warehouses must exist -----------------------------
      const warehouses = await tx.warehouse.findMany({
        where: { id: { in: [sourceWarehouseId, targetWarehouseId] } },
        select: { id: true },
      });

      if (warehouses.length !== 2) {
        throw new TransferError("Source or target warehouse no longer exists.");
      }

      // --- Step 1: validate EVERY line before moving anything -------------
      // Collect all shortfalls so the user sees the full picture at once,
      // rather than fixing one line and hitting the next.
      const sourceRows = await tx.warehouseInventory.findMany({
        where: {
          warehouseId: sourceWarehouseId,
          productId: { in: items.map((item) => item.productId) },
        },
        include: { product: { select: { sku: true, name: true } } },
      });

      const stockByProduct = new Map(sourceRows.map((row) => [row.productId, row]));
      const shortfalls: string[] = [];

      for (const item of items) {
        const row = stockByProduct.get(item.productId);

        if (!row) {
          shortfalls.push(
            `Product #${item.productId} is not stocked in the source warehouse.`,
          );
          continue;
        }

        if (row.quantity < item.quantity) {
          shortfalls.push(
            `${row.product.sku} (${row.product.name}): requested ${item.quantity}, available ${row.quantity}.`,
          );
        }
      }

      if (shortfalls.length > 0) {
        throw new TransferError(
          "Insufficient stock in the source warehouse. Nothing was transferred.",
          shortfalls,
        );
      }

      // --- Step 2: record the transfer as DRAFT with its line items -------
      const draft = await tx.stockTransfer.create({
        data: {
          sourceWarehouseId,
          targetWarehouseId,
          status: "DRAFT",
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          },
        },
        select: { id: true },
      });

      // --- Step 3: move the stock ----------------------------------------
      for (const item of items) {
        // The `quantity: { gte }` filter makes the deduction conditional in
        // SQL itself. If a concurrent transfer drained the stock between the
        // check above and this write, zero rows match and we roll back
        // instead of driving the balance negative.
        const deducted = await tx.warehouseInventory.updateMany({
          where: {
            warehouseId: sourceWarehouseId,
            productId: item.productId,
            quantity: { gte: item.quantity },
          },
          data: { quantity: { decrement: item.quantity } },
        });

        if (deducted.count !== 1) {
          throw new TransferError(
            "Stock levels changed while this transfer was being processed. Nothing was transferred - please try again.",
          );
        }

        // Creates the row when the target warehouse has never stocked the
        // product, otherwise adds to what is already there.
        await tx.warehouseInventory.upsert({
          where: {
            warehouseId_productId: {
              warehouseId: targetWarehouseId,
              productId: item.productId,
            },
          },
          create: {
            warehouseId: targetWarehouseId,
            productId: item.productId,
            quantity: item.quantity,
            reorderLevel: 0,
          },
          update: { quantity: { increment: item.quantity } },
        });
      }

      // --- Step 4: only now is the transfer COMPLETED ---------------------
      return tx.stockTransfer.update({
        where: { id: draft.id },
        data: { status: "COMPLETED", completedAt: new Date() },
        select: { id: true },
      });
    });

    revalidatePath("/inventory");
    revalidatePath("/transfers");

    return {
      status: "success",
      message: `Transfer #${transfer.id} completed. Stock has been moved.`,
      transferId: transfer.id,
    };
  } catch (error) {
    if (error instanceof TransferError) {
      return { status: "error", message: error.message, details: error.details };
    }

    console.error("Stock transfer failed:", error);

    return {
      status: "error",
      message:
        "Something went wrong while processing the transfer. The database was rolled back and no stock was moved.",
    };
  }
}
