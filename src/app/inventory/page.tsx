import { WarehouseFilter } from "@/components/warehouse-filter";
import { getInventoryOverview, getWarehouses } from "@/server/inventory";

export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 0,
});

const preciseCurrency = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

const number = new Intl.NumberFormat("en-GB");

export default async function InventoryPage({
  searchParams,
}: PageProps<"/inventory">) {
  const params = await searchParams;
  const raw = Array.isArray(params.warehouse)
    ? params.warehouse[0]
    : params.warehouse;
  const parsed = Number(raw);
  const warehouseId = Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;

  const [warehouses, rows] = await Promise.all([
    getWarehouses(),
    getInventoryOverview(warehouseId),
  ]);

  const selected = warehouses.find((warehouse) => warehouse.id === warehouseId);
  const lowStockCount = rows.filter((row) => row.isLowStock).length;
  const totalValue = rows.reduce((sum, row) => sum + row.stockValue, 0);
  const totalUnits = rows.reduce((sum, row) => sum + row.totalQuantity, 0);
  // Scales the inline quantity bars. Guarded so an all-zero table cannot
  // divide by zero.
  const peakQuantity = Math.max(1, ...rows.map((row) => row.totalQuantity));

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="eyebrow">Feature A</p>
          <h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">
            Inventory overview
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {selected ? (
              <>
                Stock held in{" "}
                <span className="font-mono text-text">{selected.code}</span> ·{" "}
                {selected.name}
              </>
            ) : (
              <>Stock totalled across all {warehouses.length} warehouses.</>
            )}
          </p>
        </div>
        <WarehouseFilter warehouses={warehouses} selectedId={warehouseId} />
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Products in scope" value={number.format(rows.length)} />
        <Stat label="Units on hand" value={number.format(totalUnits)} />
        <Stat
          label="Low stock alerts"
          value={number.format(lowStockCount)}
          tone={lowStockCount > 0 ? "warn" : "ok"}
          caption={
            lowStockCount > 0
              ? "At or below reorder level"
              : "Every line above reorder level"
          }
        />
        <Stat
          label="Stock value"
          value={currency.format(totalValue)}
          tone="accent"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border-strong bg-surface-2/60 text-left">
                <Th className="w-8 pl-4">
                  <span className="sr-only">Alert</span>
                </Th>
                <Th>SKU</Th>
                <Th>Product</Th>
                <Th align="right">Unit price</Th>
                <Th align="right">
                  {selected ? "Quantity" : "Total quantity"}
                </Th>
                <Th align="right">Stock value</Th>
                <Th align="right" className="pr-4">
                  Status
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <p className="text-sm font-medium">No inventory records</p>
                    <p className="mt-1 text-sm text-muted">
                      Run <span className="font-mono">npm run db:seed</span> to
                      load the sample data.
                    </p>
                  </td>
                </tr>
              )}

              {rows.map((row) => (
                <tr
                  key={row.productId}
                  className={`border-b border-border align-top transition-colors last:border-b-0 hover:bg-surface-2/50 ${
                    row.isLowStock ? "row-flag" : ""
                  }`}
                >
                  <td className="py-4 pl-4" />

                  <td className="py-4 pr-4">
                    <span className="font-mono text-xs text-muted">
                      {row.sku}
                    </span>
                  </td>

                  <td className="max-w-xs py-4 pr-4">
                    <p className="font-medium leading-snug">{row.name}</p>
                    {!selected && row.breakdown.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {row.breakdown.map((entry) => (
                          <span
                            key={entry.warehouseId}
                            title={`${entry.warehouseName} - reorder level ${entry.reorderLevel}`}
                            className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              entry.isLow
                                ? "border-warn/40 bg-warn-soft text-warn"
                                : "border-border bg-surface-2 text-muted"
                            }`}
                          >
                            {entry.warehouseCode}
                            <span className="text-text">{entry.quantity}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="py-4 pr-4 text-right font-mono text-xs tabular-nums text-muted">
                    {preciseCurrency.format(row.unitPrice)}
                  </td>

                  <td className="py-4 pr-4 text-right">
                    <div className="font-mono text-base font-semibold tabular-nums">
                      {number.format(row.totalQuantity)}
                    </div>
                    {/* Quantity relative to the largest line in view - turns a
                        column of numbers into something scannable at a glance. */}
                    <div className="mt-1.5 ml-auto h-1 w-20 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className={`h-full rounded-full ${
                          row.isLowStock ? "bg-warn" : "bg-accent"
                        }`}
                        style={{
                          width: `${Math.max(
                            2,
                            (row.totalQuantity / peakQuantity) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </td>

                  <td className="py-4 pr-4 text-right font-mono text-xs tabular-nums text-muted">
                    {currency.format(row.stockValue)}
                  </td>

                  <td className="py-4 pr-4 text-right">
                    {row.isLowStock ? (
                      <span
                        title={row.breakdown
                          .filter((entry) => entry.isLow)
                          .map(
                            (entry) =>
                              `${entry.warehouseCode}: ${entry.quantity} <= ${entry.reorderLevel}`,
                          )
                          .join("\n")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-2.5 py-1 text-[11px] font-medium text-warn"
                      >
                        <span className="size-1.5 rounded-full bg-warn" />
                        Low stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/25 bg-ok-soft px-2.5 py-1 text-[11px] font-medium text-ok">
                        <span className="size-1.5 rounded-full bg-ok" />
                        OK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="border-t border-border bg-surface-2/40 px-4 py-3 text-xs text-muted">
          A product is flagged low when its quantity is at or below the reorder
          level in <span className="font-medium text-text">any</span> single
          warehouse — hover a badge to see which.
        </p>
      </section>
    </div>
  );
}

function Th({
  children,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      className={`px-0 py-3 pr-4 text-[11px] font-medium uppercase tracking-[0.1em] text-faint ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </th>
  );
}

function Stat({
  label,
  value,
  caption,
  tone = "default",
}: {
  label: string;
  value: string;
  caption?: string;
  tone?: "default" | "accent" | "warn" | "ok";
}) {
  const rule = {
    default: "bg-border-strong",
    accent: "bg-accent",
    warn: "bg-warn",
    ok: "bg-ok",
  }[tone];

  const valueColor = {
    default: "text-text",
    accent: "text-text",
    warn: "text-warn",
    ok: "text-text",
  }[tone];

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface px-4 py-4">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-0.5 ${rule}`} />
      <p className="eyebrow">{label}</p>
      <p
        className={`mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums ${valueColor}`}
      >
        {value}
      </p>
      {caption && <p className="mt-1 text-[11px] text-faint">{caption}</p>}
    </div>
  );
}
