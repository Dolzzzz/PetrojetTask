-- CreateEnum
CREATE TYPE "transfer_status" AS ENUM ('DRAFT', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse_inventory" (
    "id" SERIAL NOT NULL,
    "warehouse_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reorder_level" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "warehouse_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" SERIAL NOT NULL,
    "source_warehouse_id" INTEGER NOT NULL,
    "target_warehouse_id" INTEGER NOT NULL,
    "status" "transfer_status" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_items" (
    "id" SERIAL NOT NULL,
    "transfer_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_code_key" ON "warehouses"("code");

-- CreateIndex
CREATE INDEX "warehouse_inventory_product_id_idx" ON "warehouse_inventory"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouse_inventory_warehouse_id_product_id_key" ON "warehouse_inventory"("warehouse_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_transfers_source_warehouse_id_idx" ON "stock_transfers"("source_warehouse_id");

-- CreateIndex
CREATE INDEX "stock_transfers_target_warehouse_id_idx" ON "stock_transfers"("target_warehouse_id");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_items_transfer_id_product_id_key" ON "transfer_items"("transfer_id", "product_id");

-- AddForeignKey
ALTER TABLE "warehouse_inventory" ADD CONSTRAINT "warehouse_inventory_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_inventory" ADD CONSTRAINT "warehouse_inventory_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_source_warehouse_id_fkey" FOREIGN KEY ("source_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_target_warehouse_id_fkey" FOREIGN KEY ("target_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_items" ADD CONSTRAINT "transfer_items_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_items" ADD CONSTRAINT "transfer_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- CHECK constraints
--
-- Prisma's schema language cannot express CHECK constraints, so they are added
-- here by hand. The migration was generated with `--create-only` for exactly
-- this reason. These are the last line of defence: even a bug in application
-- code cannot push stock negative or record a transfer to the same warehouse.
-- ---------------------------------------------------------------------------

ALTER TABLE "warehouse_inventory"
    ADD CONSTRAINT "warehouse_inventory_quantity_non_negative"
    CHECK ("quantity" >= 0);

ALTER TABLE "warehouse_inventory"
    ADD CONSTRAINT "warehouse_inventory_reorder_level_non_negative"
    CHECK ("reorder_level" >= 0);

ALTER TABLE "transfer_items"
    ADD CONSTRAINT "transfer_items_quantity_positive"
    CHECK ("quantity" > 0);

ALTER TABLE "stock_transfers"
    ADD CONSTRAINT "stock_transfers_source_differs_from_target"
    CHECK ("source_warehouse_id" <> "target_warehouse_id");
