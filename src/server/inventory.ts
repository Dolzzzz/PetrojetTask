import "server-only";

import { prisma } from "@/lib/prisma";

export type WarehouseOption = {
  id: number;
  code: string;
  name: string;
  location: string;
};

export type WarehouseBreakdown = {
  warehouseId: number;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  reorderLevel: number;
  isLow: boolean;
};

export type InventoryRow = {
  productId: number;
  sku: string;
  name: string;
  unitPrice: number;
  totalQuantity: number;
  stockValue: number;
  /** True when ANY warehouse in scope is at or below its reorder level. */
  isLowStock: boolean;
  breakdown: WarehouseBreakdown[];
};

export async function getWarehouses(): Promise<WarehouseOption[]> {
  return prisma.warehouse.findMany({ orderBy: { code: "asc" } });
}

/**
 * Inventory overview.
 *
 * One query pulls every product with its per-warehouse rows: the low-stock rule
 * is per warehouse ("quantity <= reorder_level in ANY warehouse"), so the rows
 * are needed regardless - aggregating them in SQL as well would just be a
 * second round trip for a number we can already sum.
 *
 * When `warehouseId` is given the scope narrows to that warehouse: totals become
 * that warehouse's quantity, and products it does not stock drop out.
 */
export async function getInventoryOverview(
  warehouseId?: number,
): Promise<InventoryRow[]> {
  const products = await prisma.product.findMany({
    orderBy: { sku: "asc" },
    include: {
      inventory: {
        where: warehouseId ? { warehouseId } : undefined,
        include: { warehouse: true },
        orderBy: { warehouse: { code: "asc" } },
      },
    },
  });

  return products
    .filter((product) => !warehouseId || product.inventory.length > 0)
    .map((product) => {
      const breakdown: WarehouseBreakdown[] = product.inventory.map((row) => ({
        warehouseId: row.warehouseId,
        warehouseCode: row.warehouse.code,
        warehouseName: row.warehouse.name,
        quantity: row.quantity,
        reorderLevel: row.reorderLevel,
        isLow: row.quantity <= row.reorderLevel,
      }));

      const totalQuantity = breakdown.reduce((sum, row) => sum + row.quantity, 0);
      const unitPrice = Number(product.unitPrice);

      return {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        unitPrice,
        totalQuantity,
        stockValue: unitPrice * totalQuantity,
        isLowStock: breakdown.some((row) => row.isLow),
        breakdown,
      };
    });
}

/** Stock on hand per warehouse, used by the transfer form to show availability. */
export async function getStockLevels() {
  const rows = await prisma.warehouseInventory.findMany({
    select: { warehouseId: true, productId: true, quantity: true },
  });

  return rows;
}

export async function getProducts() {
  const products = await prisma.product.findMany({
    orderBy: { sku: "asc" },
    select: { id: true, sku: true, name: true },
  });

  return products;
}

export async function getTransfers() {
  const transfers = await prisma.stockTransfer.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      sourceWarehouse: { select: { code: true, name: true } },
      targetWarehouse: { select: { code: true, name: true } },
      items: { include: { product: { select: { sku: true, name: true } } } },
    },
  });

  return transfers;
}
