import { z } from "zod";

export const transferItemSchema = z.object({
  productId: z.coerce.number().int().positive("Pick a product for every line."),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than 0."),
});

export const stockTransferSchema = z
  .object({
    sourceWarehouseId: z.coerce
      .number()
      .int()
      .positive("Pick a source warehouse."),
    targetWarehouseId: z.coerce
      .number()
      .int()
      .positive("Pick a target warehouse."),
    items: z
      .array(transferItemSchema)
      .min(1, "Add at least one line item to the transfer."),
  })
  .refine((data) => data.sourceWarehouseId !== data.targetWarehouseId, {
    error: "Source and target warehouse must be different.",
    path: ["targetWarehouseId"],
  })
  .refine(
    (data) =>
      new Set(data.items.map((item) => item.productId)).size ===
      data.items.length,
    {
      error: "Each product can only appear once per transfer.",
      path: ["items"],
    },
  );

export type StockTransferInput = z.infer<typeof stockTransferSchema>;
