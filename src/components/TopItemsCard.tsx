import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight } from "lucide-react";
import type { Receipt } from "../types/receipt";
import { computeTopItems } from "../lib/analytics";
import { formatCents } from "../lib/money";

type SortKey = "item" | "trips" | "units" | "lastPurchased" | "spend";
type SortDir = "asc" | "desc";
type LimitOption = 15 | 30 | "ALL";

interface TopItemsCardProps {
  receipts: Receipt[];
  onInspectItem: (query: string) => void;
}

const COLUMNS: Array<{
  key: SortKey;
  label: string;
  align: "left" | "right";
}> = [
  { key: "item", label: "Item", align: "left" },
  { key: "trips", label: "Trips", align: "right" },
  { key: "units", label: "Units", align: "right" },
  { key: "lastPurchased", label: "Last Purchased", align: "right" },
  { key: "spend", label: "Total Spend", align: "right" },
];

export function TopItemsCard({ receipts, onInspectItem }: TopItemsCardProps) {
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [useNetPrice, setUseNetPrice] = useState(true);
  const [limit, setLimit] = useState<LimitOption>(15);

  const { all } = useMemo(
    () => computeTopItems(receipts, { useNetPrice }),
    [receipts, useNetPrice]
  );

  const sortedRows = useMemo(() => {
    const copy = [...all];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "item") {
        cmp = a.description.localeCompare(b.description);
      } else if (sortKey === "trips") {
        cmp = a.tripCount - b.tripCount;
      } else if (sortKey === "units") {
        cmp = a.totalUnits - b.totalUnits;
      } else if (sortKey === "lastPurchased") {
        cmp = a.lastPurchasedDate.localeCompare(b.lastPurchasedDate);
      } else {
        cmp = a.totalSpendCents - b.totalSpendCents;
      }
      if (cmp === 0) {
        cmp = a.totalSpendCents - b.totalSpendCents;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return limit === "ALL" ? copy : copy.slice(0, limit);
  }, [all, sortKey, sortDir, limit]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "item" ? "asc" : "desc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#0060a9] dark:text-sky-400 shrink-0" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#0060a9] dark:text-sky-400 shrink-0" />
    );
  };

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
            {([15, 30, "ALL"] as const).map((opt) => (
              <button
                key={String(opt)}
                type="button"
                onClick={() => setLimit(opt)}
                className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                  limit === opt
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {opt === "ALL" ? "All" : `Top ${opt}`}
              </button>
            ))}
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

      {sortedRows.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          No merchandise items found for the current filter.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide border-y border-slate-100 dark:border-slate-800 sm:rounded-xl">
              <tr>
                <th className="py-2.5 pl-4 pr-2 sm:pl-3 text-right font-semibold w-10">
                  #
                </th>
                {COLUMNS.map((col) => {
                  const isActive = sortKey === col.key;
                  const ariaSort = isActive
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={ariaSort}
                      className={`py-2.5 px-2.5 font-semibold whitespace-nowrap ${
                        col.align === "right" ? "text-right" : "text-left"
                      } ${col.key === "spend" ? "pr-4 sm:pr-3" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors ${
                          col.align === "right" ? "justify-end" : "justify-start"
                        } ${
                          isActive
                            ? "text-[#0060a9] dark:text-sky-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRows.map((item, idx) => (
                <tr
                  key={item.itemNumber || item.description}
                  tabIndex={0}
                  onClick={() =>
                    onInspectItem(item.itemNumber || item.description)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onInspectItem(item.itemNumber || item.description);
                    }
                  }}
                  className="group cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800/60 transition-colors"
                >
                  <td className="py-2.5 pl-4 pr-2 sm:pl-3 text-right text-xs font-semibold text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2.5 min-w-0 max-w-[260px]">
                    <div className="font-medium truncate flex items-center gap-1 group-hover:text-[#0060a9] dark:group-hover:text-sky-400">
                      <span className="truncate">{item.description}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 shrink-0" />
                    </div>
                    {item.itemNumber && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        #{item.itemNumber}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {item.tripCount}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {item.totalUnits}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {item.lastPurchasedDate}
                  </td>
                  <td className="py-2.5 pl-2.5 pr-4 sm:pr-3 text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatCents(item.totalSpendCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
