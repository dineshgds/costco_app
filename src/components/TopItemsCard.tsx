import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Receipt } from "../types/receipt";
import { computeTopItems } from "../lib/analytics";
import { formatCents } from "../lib/money";

interface TopItemsCardProps {
  receipts: Receipt[];
  onInspectItem: (query: string) => void;
}

export function TopItemsCard({ receipts, onInspectItem }: TopItemsCardProps) {
  const [sortBy, setSortBy] = useState<"spend" | "frequency">("spend");
  const [useNetPrice, setUseNetPrice] = useState(true);

  const { bySpend, byFrequency } = useMemo(
    () => computeTopItems(receipts, { useNetPrice, limit: 12 }),
    [receipts, useNetPrice]
  );

  const rows = sortBy === "spend" ? bySpend : byFrequency;
  const maxVal =
    rows.length === 0
      ? 1
      : sortBy === "spend"
        ? Math.max(...rows.map((r) => r.totalSpendCents), 1)
        : Math.max(...rows.map((r) => r.tripCount), 1);

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Top Items</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Excludes discount offsets, membership fees, and price adjustments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setSortBy("spend")}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                sortBy === "spend"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              By Spend
            </button>
            <button
              type="button"
              onClick={() => setSortBy("frequency")}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                sortBy === "frequency"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Most Frequent
            </button>
          </div>

          <button
            type="button"
            onClick={() => setUseNetPrice((v) => !v)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {useNetPrice ? "Net (after savings)" : "Shelf price"}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          No merchandise items found for the current filter.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((item, idx) => {
            const pct =
              sortBy === "spend"
                ? Math.max(4, Math.round((item.totalSpendCents / maxVal) * 100))
                : Math.max(4, Math.round((item.tripCount / maxVal) * 100));
            return (
              <li key={item.itemNumber || item.description}>
                <button
                  type="button"
                  onClick={() =>
                    onInspectItem(item.itemNumber || item.description)
                  }
                  className="w-full py-2.5 text-left group hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-400 w-5 text-right tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate flex items-center gap-1 group-hover:text-[#0060a9] dark:group-hover:text-sky-400">
                          <span className="truncate">{item.description}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 shrink-0" />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.itemNumber ? `#${item.itemNumber} · ` : ""}
                          {item.tripCount} {item.tripCount === 1 ? "trip" : "trips"} ·{" "}
                          {item.totalUnits} {item.totalUnits === 1 ? "unit" : "units"}
                          {useNetPrice && item.totalSavingsCents !== 0 && (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {" "}
                              · saved {formatCents(Math.abs(item.totalSavingsCents))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-semibold">
                        {formatCents(item.totalSpendCents)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 ml-7 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0060a9] dark:bg-sky-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
