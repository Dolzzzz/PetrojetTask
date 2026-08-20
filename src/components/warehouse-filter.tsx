"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import type { WarehouseOption } from "@/server/inventory";

type Props = {
  warehouses: WarehouseOption[];
  selectedId?: number;
};

export function WarehouseFilter({ warehouses, selectedId }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor="warehouse-filter" className="eyebrow">
        Filter
      </label>
      <div className="relative">
        <select
          id="warehouse-filter"
          value={selectedId ?? ""}
          disabled={isPending}
          onChange={(event) => {
            const value = event.target.value;

            startTransition(() => {
              router.push(value ? `/inventory?warehouse=${value}` : "/inventory");
            });
          }}
          className="appearance-none rounded-lg border border-border bg-surface py-2 pl-3 pr-9 text-sm font-medium transition-colors hover:border-border-strong disabled:opacity-60"
        >
          <option value="">All warehouses</option>
          {warehouses.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} — {warehouse.name}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden
          className={`pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted ${
            isPending ? "animate-pulse" : ""
          }`}
        >
          <path
            d="m6 8 4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
