import { TransferForm } from "@/components/transfer-form";
import { getProducts, getStockLevels, getWarehouses } from "@/server/inventory";

export const dynamic = "force-dynamic";

export default async function NewTransferPage() {
  const [warehouses, products, stock] = await Promise.all([
    getWarehouses(),
    getProducts(),
    getStockLevels(),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">Feature B</p>
        <h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">
          New stock transfer
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Move one or more products between warehouses. Deducting from the
          source, adding to the target and marking the transfer{" "}
          <span className="font-mono text-xs text-text">COMPLETED</span> all
          happen inside a single database transaction — if any line fails,
          nothing moves.
        </p>
      </header>

      <TransferForm warehouses={warehouses} products={products} stock={stock} />
    </div>
  );
}
