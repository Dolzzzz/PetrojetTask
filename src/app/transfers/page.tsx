import Link from "next/link";

import { getTransfers } from "@/server/inventory";

export const dynamic = "force-dynamic";

const statusTone: Record<string, string> = {
  COMPLETED: "border-ok/25 bg-ok-soft text-ok",
  DRAFT: "border-border-strong bg-surface-2 text-muted",
  CANCELLED: "border-danger/25 bg-danger-soft text-danger",
};

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function TransfersPage() {
  const transfers = await getTransfers();

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="eyebrow">Movement log</p>
          <h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">
            Stock transfers
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            The 50 most recent transfers and the lines they moved.
          </p>
        </div>
        <Link
          href="/transfers/new"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
            <path
              d="M10 4.5v11M4.5 10h11"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          New transfer
        </Link>
      </header>

      {transfers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface px-6 py-16 text-center">
          <p className="text-sm font-medium">No transfers yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
            Once you move stock between warehouses, every movement lands here
            with its line items and final status.
          </p>
          <Link
            href="/transfers/new"
            className="mt-5 inline-flex rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-surface-2"
          >
            Create the first transfer
          </Link>
        </div>
      ) : (
        <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-px before:bg-border sm:before:left-[19px]">
          {transfers.map((transfer) => {
            const units = transfer.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            );

            return (
              <li key={transfer.id} className="relative pl-10 sm:pl-12">
                <span
                  aria-hidden
                  className="absolute left-0 top-4 flex size-8 items-center justify-center rounded-full border border-border bg-surface font-mono text-[10px] text-muted sm:size-10"
                >
                  #{transfer.id}
                </span>

                <article className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Route
                      from={transfer.sourceWarehouse.code}
                      to={transfer.targetWarehouse.code}
                    />
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                        statusTone[transfer.status] ?? statusTone.DRAFT
                      }`}
                    >
                      {transfer.status}
                    </span>
                    <span className="ml-auto font-mono text-[11px] text-faint">
                      {dateTime.format(transfer.createdAt)}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-1.5 border-t border-border pt-3">
                    {transfer.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-baseline gap-3 text-sm"
                      >
                        <span className="w-28 shrink-0 font-mono text-[11px] text-muted">
                          {item.product.sku}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-muted">
                          {item.product.name}
                        </span>
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="mt-3 border-t border-border pt-2.5 text-[11px] text-faint">
                    {transfer.items.length} line
                    {transfer.items.length === 1 ? "" : "s"} · {units} unit
                    {units === 1 ? "" : "s"} moved
                  </p>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Route({ from, to }: { from: string; to: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-sm">
      <span className="rounded border border-border bg-surface-2 px-2 py-0.5 text-xs">
        {from}
      </span>
      <svg viewBox="0 0 24 12" fill="none" aria-hidden className="h-3 w-6 text-accent">
        <path
          d="M1 6h20m0 0-4-4m4 4-4 4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="rounded border border-accent/30 bg-accent-soft px-2 py-0.5 text-xs text-accent">
        {to}
      </span>
    </span>
  );
}
