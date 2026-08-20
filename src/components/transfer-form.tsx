"use client";

import Link from "next/link";
import { useActionState, useId, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

import { createStockTransfer } from "@/server/transfers";
import type { TransferFormState } from "@/server/transfers";
import type { WarehouseOption } from "@/server/inventory";

// Lives here rather than in the action module: a "use server" file may only
// export async functions, so a plain constant cannot be exported from it.
const initialTransferFormState: TransferFormState = { status: "idle" };

type ProductOption = { id: number; sku: string; name: string };
type StockLevel = { warehouseId: number; productId: number; quantity: number };

type LineItem = {
  /**
   * Stable React key so rows are not re-mounted when one is removed. It is
   * deliberately NOT used for DOM ids: this counter advances independently on
   * the server and in the browser, so rendering it into markup would cause a
   * hydration mismatch. Element ids come from `useId` + the row index instead.
   */
  key: number;
  productId: string;
  quantity: string;
};

type Props = {
  warehouses: WarehouseOption[];
  products: ProductOption[];
  stock: StockLevel[];
};

let nextKey = 1;

function newLine(): LineItem {
  return { key: nextKey++, productId: "", quantity: "1" };
}

export function TransferForm({ warehouses, products, stock }: Props) {
  const [state, formAction] = useActionState(
    createStockTransfer,
    initialTransferFormState,
  );

  const formId = useId();
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [lines, setLines] = useState<LineItem[]>(() => [newLine()]);

  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  // productId -> quantity available in the currently selected source warehouse
  const availability = useMemo(() => {
    const map = new Map<number, number>();

    if (!sourceId) return map;

    for (const row of stock) {
      if (row.warehouseId === Number(sourceId)) {
        map.set(row.productId, row.quantity);
      }
    }

    return map;
  }, [sourceId, stock]);

  const sameWarehouse =
    sourceId !== "" && targetId !== "" && sourceId === targetId;

  const chosenProductIds = lines
    .map((line) => line.productId)
    .filter((value) => value !== "");
  const hasDuplicates =
    new Set(chosenProductIds).size !== chosenProductIds.length;

  const updateLine = (key: number, patch: Partial<LineItem>) => {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  };

  const removeLine = (key: number) => {
    setLines((current) =>
      current.length === 1
        ? current
        : current.filter((line) => line.key !== key),
    );
  };

  const swapWarehouses = () => {
    setSourceId(targetId);
    setTargetId(sourceId);
  };

  const blockedClientSide = sameWarehouse || hasDuplicates;

  const sourceWarehouse = warehouses.find(
    (warehouse) => String(warehouse.id) === sourceId,
  );
  const targetWarehouse = warehouses.find(
    (warehouse) => String(warehouse.id) === targetId,
  );

  const readyLines = lines.filter(
    (line) => line.productId !== "" && Number(line.quantity) > 0,
  );
  const totalUnits = readyLines.reduce(
    (sum, line) => sum + Number(line.quantity),
    0,
  );

  // Hard blockers: structurally invalid, so submission is disabled.
  const blockers: string[] = [];
  if (!sourceId) blockers.push("Pick a source warehouse");
  if (!targetId) blockers.push("Pick a target warehouse");
  if (sameWarehouse) blockers.push("Source and target must differ");
  if (hasDuplicates) blockers.push("A product is listed twice");
  if (readyLines.length === 0) blockers.push("Add at least one line item");

  // Soft warning: this stock snapshot was taken when the page loaded and may
  // already be stale, so a shortfall does NOT disable submit - the server
  // re-checks inside the transaction and rolls back if it still fails. It is
  // surfaced here so the summary never claims "ready" while a line is red.
  const overdrawnCount = readyLines.filter((line) => {
    if (!sourceId) return false;

    const available = availability.get(Number(line.productId));

    return available === undefined || Number(line.quantity) > available;
  }).length;

  return (
    <div className="space-y-5">
      {state.status === "success" && (
        <Banner tone="ok" title={state.message ?? "Transfer completed."}>
          <div className="mt-2.5 flex flex-wrap gap-3">
            <Link
              href="/inventory"
              className="rounded-md border border-ok/30 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-ok/10"
            >
              View inventory
            </Link>
            <Link
              href="/transfers"
              className="rounded-md border border-ok/30 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-ok/10"
            >
              View transfers
            </Link>
          </div>
        </Banner>
      )}

      {state.status === "error" && (
        <Banner tone="danger" title={state.message ?? "Transfer failed."}>
          {state.details && state.details.length > 0 && (
            <ul className="mt-2 space-y-1">
              {state.details.map((detail) => (
                <li key={detail} className="flex gap-2 text-xs">
                  <span aria-hidden className="text-danger">
                    •
                  </span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          )}
          {state.fieldErrors && (
            <ul className="mt-2 space-y-1">
              {Object.entries(state.fieldErrors).map(([field, messages]) => (
                <li key={field} className="flex gap-2 text-xs">
                  <span aria-hidden className="text-danger">
                    •
                  </span>
                  <span>{messages.join(" ")}</span>
                </li>
              ))}
            </ul>
          )}
        </Banner>
      )}

      <form
        action={formAction}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="space-y-5">
          {/* ---------------------------------------------------------- route */}
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <p className="eyebrow">Route</p>

            <div className="mt-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <WarehouseSelect
                id="sourceWarehouseId"
                name="sourceWarehouseId"
                label="From"
                value={sourceId}
                onChange={setSourceId}
                warehouses={warehouses}
              />

              <button
                type="button"
                onClick={swapWarehouses}
                title="Swap source and target"
                aria-label="Swap source and target warehouse"
                className="mx-auto flex size-9 shrink-0 items-center justify-center self-center rounded-lg border border-border text-muted transition-colors hover:bg-surface-2 hover:text-accent sm:mt-5"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden
                  className="size-4"
                >
                  <path
                    d="M4 7h11m0 0-3-3m3 3-3 3M16 13H5m0 0 3-3m-3 3 3 3"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <WarehouseSelect
                id="targetWarehouseId"
                name="targetWarehouseId"
                label="To"
                value={targetId}
                onChange={setTargetId}
                warehouses={warehouses}
                invalid={sameWarehouse}
              />
            </div>

            {sameWarehouse && (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-danger">
                <Dot />
                Source and target warehouse must be different.
              </p>
            )}
          </section>

          {/* ----------------------------------------------------- line items */}
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Line items</p>
                <p className="mt-1.5 text-xs text-muted">
                  {lines.length} line{lines.length === 1 ? "" : "s"} · each
                  product may appear once
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLines((current) => [...current, newLine()])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-2 hover:text-accent"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden
                  className="size-3.5"
                >
                  <path
                    d="M10 4.5v11M4.5 10h11"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
                Add item
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {lines.map((line, index) => {
                const available = line.productId
                  ? availability.get(Number(line.productId))
                  : undefined;
                const requested = Number(line.quantity);
                const exceedsStock =
                  available !== undefined &&
                  Number.isFinite(requested) &&
                  requested > available;

                const productFieldId = `${formId}-product-${index}`;
                const quantityFieldId = `${formId}-quantity-${index}`;

                const isDuplicate =
                  line.productId !== "" &&
                  chosenProductIds.filter((id) => id === line.productId).length >
                    1;

                return (
                  <div
                    key={line.key}
                    className={`rounded-lg border bg-surface-2/40 p-3 transition-colors ${
                      exceedsStock || isDuplicate
                        ? "border-danger/40"
                        : "border-border"
                    }`}
                  >
                    <div className="flex flex-wrap items-end gap-3">
                      <span
                        aria-hidden
                        className="mb-2.5 hidden size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface font-mono text-[10px] text-muted sm:flex"
                      >
                        {index + 1}
                      </span>

                      <div className="min-w-[14rem] flex-1 space-y-1.5">
                        <label
                          htmlFor={productFieldId}
                          className="block text-[11px] font-medium text-muted"
                        >
                          Product
                        </label>
                        <select
                          id={productFieldId}
                          name="productId"
                          required
                          value={line.productId}
                          onChange={(event) =>
                            updateLine(line.key, {
                              productId: event.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm transition-colors hover:border-border-strong"
                        >
                          <option value="">Select a product</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.sku} — {product.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-28 space-y-1.5">
                        <label
                          htmlFor={quantityFieldId}
                          className="block text-[11px] font-medium text-muted"
                        >
                          Quantity
                        </label>
                        <input
                          id={quantityFieldId}
                          name="quantity"
                          type="number"
                          min={1}
                          step={1}
                          required
                          value={line.quantity}
                          onChange={(event) =>
                            updateLine(line.key, {
                              quantity: event.target.value,
                            })
                          }
                          aria-invalid={exceedsStock}
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-right font-mono text-sm tabular-nums transition-colors hover:border-border-strong aria-[invalid=true]:border-danger"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        disabled={lines.length === 1}
                        title="Remove this line"
                        aria-label={`Remove line ${index + 1}`}
                        className="mb-0.5 flex size-9 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-muted"
                      >
                        <svg
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden
                          className="size-4"
                        >
                          <path
                            d="M5 5.5h10M8.5 8.5v5m3-5v5M6.5 5.5 7 15.5h6l.5-10M8 5.5V4h4v1.5"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>

                    {isDuplicate && (
                      <p className="mt-2.5 flex items-center gap-1.5 text-xs text-danger">
                        <Dot />
                        This product is already on another line.
                      </p>
                    )}

                    {line.productId && sourceId && !isDuplicate && (
                      <AvailabilityMeter
                        available={available}
                        requested={requested}
                        exceeds={exceedsStock}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* --------------------------------------------------------- summary */}
        <aside className="space-y-3 lg:sticky lg:top-8">
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="border-b border-border px-4 py-3">
              <p className="eyebrow">Transfer summary</p>
            </div>

            <div className="space-y-4 px-4 py-4">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span
                  className={`min-w-0 flex-1 truncate rounded border px-2 py-1.5 text-center ${
                    sourceWarehouse
                      ? "border-border bg-surface-2"
                      : "border-dashed border-border text-faint"
                  }`}
                >
                  {sourceWarehouse?.code ?? "source"}
                </span>
                <svg
                  viewBox="0 0 24 12"
                  fill="none"
                  aria-hidden
                  className={`h-3 w-5 shrink-0 ${
                    sourceWarehouse && targetWarehouse && !sameWarehouse
                      ? "text-accent"
                      : "text-faint"
                  }`}
                >
                  <path
                    d="M1 6h20m0 0-4-4m4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  className={`min-w-0 flex-1 truncate rounded border px-2 py-1.5 text-center ${
                    targetWarehouse && !sameWarehouse
                      ? "border-accent/30 bg-accent-soft text-accent"
                      : "border-dashed border-border text-faint"
                  }`}
                >
                  {targetWarehouse?.code ?? "target"}
                </span>
              </div>

              {readyLines.length > 0 ? (
                <ul className="space-y-1.5 border-t border-border pt-3">
                  {readyLines.map((line) => {
                    const product = productsById.get(Number(line.productId));

                    return (
                      <li
                        key={line.key}
                        className="flex items-baseline gap-2 text-xs"
                      >
                        <span className="min-w-0 flex-1 truncate font-mono text-muted">
                          {product?.sku}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {line.quantity}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="border-t border-border pt-3 text-xs text-faint">
                  No complete lines yet.
                </p>
              )}

              <div className="flex items-end justify-between border-t border-border pt-3">
                <span className="eyebrow">Total units</span>
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {totalUnits}
                </span>
              </div>
            </div>

            <div className="border-t border-border bg-surface-2/40 px-4 py-3">
              {blockers.length > 0 ? (
                <ul className="space-y-1">
                  {blockers.map((blocker) => (
                    <li
                      key={blocker}
                      className="flex items-center gap-2 text-[11px] text-muted"
                    >
                      <span className="size-1 rounded-full bg-faint" />
                      {blocker}
                    </li>
                  ))}
                </ul>
              ) : overdrawnCount > 0 ? (
                <p className="flex items-start gap-2 text-[11px] font-medium text-warn">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-warn" />
                  <span>
                    {overdrawnCount} line{overdrawnCount === 1 ? "" : "s"} exceed
                    {overdrawnCount === 1 ? "s" : ""} source stock — the server
                    will reject this and roll back.
                  </span>
                </p>
              ) : (
                <p className="flex items-center gap-2 text-[11px] font-medium text-ok">
                  <span className="size-1.5 rounded-full bg-ok" />
                  Ready to execute
                </p>
              )}
            </div>
          </div>

          <SubmitButton disabled={blockedClientSide} />

          <p className="px-1 text-[11px] leading-relaxed text-faint">
            Stock only moves if every line passes validation. The deduction,
            the credit and the status change run in one transaction.
          </p>
        </aside>
      </form>
    </div>
  );
}

function WarehouseSelect({
  id,
  name,
  label,
  value,
  onChange,
  warehouses,
  invalid = false,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  warehouses: WarehouseOption[];
  invalid?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[11px] font-medium text-muted">
        {label}
      </label>
      <select
        id={id}
        name={name}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm transition-colors hover:border-border-strong aria-[invalid=true]:border-danger"
      >
        <option value="">Select a warehouse</option>
        {warehouses.map((warehouse) => (
          <option key={warehouse.id} value={warehouse.id}>
            {warehouse.code} — {warehouse.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Requested-vs-available bar for one line. */
function AvailabilityMeter({
  available,
  requested,
  exceeds,
}: {
  available: number | undefined;
  requested: number;
  exceeds: boolean;
}) {
  if (available === undefined) {
    return (
      <p className="mt-2.5 flex items-center gap-1.5 text-xs text-danger">
        <Dot />
        Not stocked in the source warehouse.
      </p>
    );
  }

  const safeRequested = Number.isFinite(requested) ? Math.max(requested, 0) : 0;
  const ratio = available === 0 ? 1 : Math.min(safeRequested / available, 1);

  return (
    <div className="mt-3">
      <div className="h-1 overflow-hidden rounded-full bg-border">
        <div
          className={`h-full rounded-full transition-all ${
            exceeds ? "bg-danger" : "bg-accent"
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <p
        className={`mt-1.5 font-mono text-[11px] ${
          exceeds ? "text-danger" : "text-muted"
        }`}
      >
        {safeRequested} of {available} available
        {exceeds && " — exceeds source stock"}
      </p>
    </div>
  );
}

function Banner({
  tone,
  title,
  children,
}: {
  tone: "ok" | "danger";
  title: string;
  children?: React.ReactNode;
}) {
  const styles =
    tone === "ok"
      ? "border-ok/30 bg-ok-soft text-ok"
      : "border-danger/30 bg-danger-soft text-danger";

  return (
    <div className={`rounded-xl border px-4 py-3.5 ${styles}`}>
      <p className="text-sm font-medium">{title}</p>
      {children}
    </div>
  );
}

function Dot() {
  return <span aria-hidden className="size-1 rounded-full bg-current" />;
}

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending ? (
        <>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden
            className="size-4 animate-spin"
          >
            <circle
              cx="10"
              cy="10"
              r="7"
              stroke="currentColor"
              strokeWidth="2"
              opacity="0.3"
            />
            <path
              d="M17 10a7 7 0 0 0-7-7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          Processing…
        </>
      ) : (
        "Execute transfer"
      )}
    </button>
  );
}
