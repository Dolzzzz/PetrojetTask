import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const warehouses = [
  { code: "WH-CAIRO-01", name: "Cairo Main Depot", location: "Nasr City, Cairo" },
  { code: "WH-ALEX-02", name: "Alexandria Port Store", location: "Dekheila, Alexandria" },
  { code: "WH-SUEZ-03", name: "Suez Field Yard", location: "Ataqa, Suez" },
];

const products = [
  { sku: "PJ-VLV-1001", name: 'Gate Valve 6" ANSI 150', unitPrice: "4250.00" },
  { sku: "PJ-VLV-1002", name: 'Ball Valve 4" ANSI 300', unitPrice: "3120.50" },
  { sku: "PJ-PIP-2001", name: 'Carbon Steel Pipe 8" Sch40 (6m)', unitPrice: "1875.00" },
  { sku: "PJ-PIP-2002", name: 'Stainless Pipe 3" Sch10 (6m)', unitPrice: "2640.75" },
  { sku: "PJ-FLG-3001", name: 'Weld Neck Flange 6" ANSI 150', unitPrice: "890.00" },
  { sku: "PJ-GSK-4001", name: "Spiral Wound Gasket Set", unitPrice: "145.25" },
  { sku: "PJ-PMP-5001", name: "Centrifugal Pump 30kW", unitPrice: "68500.00" },
  { sku: "PJ-SAF-6001", name: "Flame Resistant Coverall", unitPrice: "720.00" },
];

// [warehouse code, product sku, quantity, reorder level]
// A few rows sit at or under the reorder level on purpose so the low-stock
// indicator has something to show on first load.
const stock: [string, string, number, number][] = [
  ["WH-CAIRO-01", "PJ-VLV-1001", 120, 25],
  ["WH-CAIRO-01", "PJ-VLV-1002", 18, 20], // low
  ["WH-CAIRO-01", "PJ-PIP-2001", 340, 50],
  ["WH-CAIRO-01", "PJ-PIP-2002", 95, 30],
  ["WH-CAIRO-01", "PJ-FLG-3001", 500, 100],
  ["WH-CAIRO-01", "PJ-GSK-4001", 1200, 200],
  ["WH-CAIRO-01", "PJ-PMP-5001", 6, 2],
  ["WH-CAIRO-01", "PJ-SAF-6001", 240, 60],

  ["WH-ALEX-02", "PJ-VLV-1001", 45, 15],
  ["WH-ALEX-02", "PJ-PIP-2001", 60, 40],
  ["WH-ALEX-02", "PJ-PIP-2002", 12, 25], // low
  ["WH-ALEX-02", "PJ-FLG-3001", 180, 80],
  ["WH-ALEX-02", "PJ-GSK-4001", 150, 150], // low (equal to reorder level)
  ["WH-ALEX-02", "PJ-SAF-6001", 90, 40],

  ["WH-SUEZ-03", "PJ-VLV-1002", 30, 10],
  ["WH-SUEZ-03", "PJ-PIP-2001", 25, 30], // low
  ["WH-SUEZ-03", "PJ-FLG-3001", 75, 25],
  ["WH-SUEZ-03", "PJ-PMP-5001", 2, 2], // low (equal to reorder level)
  ["WH-SUEZ-03", "PJ-SAF-6001", 310, 50],
];

async function main() {
  console.log("Seeding...");

  // Clear in FK-safe order so the seed can be re-run.
  await prisma.transferItem.deleteMany();
  await prisma.stockTransfer.deleteMany();
  await prisma.warehouseInventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  await prisma.warehouse.createMany({ data: warehouses });
  await prisma.product.createMany({ data: products });

  const warehouseIds = new Map(
    (await prisma.warehouse.findMany({ select: { id: true, code: true } })).map(
      (warehouse) => [warehouse.code, warehouse.id],
    ),
  );
  const productIds = new Map(
    (await prisma.product.findMany({ select: { id: true, sku: true } })).map(
      (product) => [product.sku, product.id],
    ),
  );

  await prisma.warehouseInventory.createMany({
    data: stock.map(([code, sku, quantity, reorderLevel]) => ({
      warehouseId: warehouseIds.get(code)!,
      productId: productIds.get(sku)!,
      quantity,
      reorderLevel,
    })),
  });

  console.log(
    `Seeded ${warehouses.length} warehouses, ${products.length} products, ${stock.length} inventory rows.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
