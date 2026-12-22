import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Receipt } from "../types/receipt";
import { formatCents } from "../lib/money";

type SortKey = "date" | "total" | "items";

const PAGE_SIZE = 25;

interface ReceiptListViewProps {
  receipts: Receipt[];
  monthFilter: string | null;
  onClearMonthFilter: () => void;
  onOpenReceipt: (receipt: Receipt) => void;
}

export function ReceiptListView({
  receipts,
  monthFilter,
  onClearMonthFilter,
  onOpenReceipt,
}: ReceiptListViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [receipts.length, monthFilter, sortKey, sortDir]);

  const sorted = useMemo(() => {
    const copy = [...receipts];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") {
        cmp = a.transactionDateTime.localeCompare(b.transactionDateTime);
      } else if (sortKey === "total") {
        cmp = a.totalCents - b.totalCents;
      } else {
        cmp = a.merchandiseUnitCount - b.merchandiseUnitCount;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [receipts, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === "desc" ? (
      <ArrowDown className="h-3.5 w-3.5 inline ml-1" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 inline ml-1" />
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight">
            Receipts ({sorted.length})
          </h2>
          {monthFilter && (
            <button
              type="button"
              onClick={onClearMonthFilter}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0060a9]/10 text-[#0060a9] dark:bg-sky-900/40 dark:text-sky-300 text-xs font-semibold"
            >
              {monthFilter}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Sort:</span>
          {(
            [
              ["date", "Date"],
              ["total", "Total"],
              ["items", "Items"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleSort(key)}
              className={`px-2.5 py-1.5 rounded-lg font-medium border transition-colors ${
                sortKey === key
                  ? "border-[#0060a9] text-[#0060a9] dark:border-sky-400 dark:text-sky-300 bg-sky-50/70 dark:bg-sky-950/40"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {label}
              {renderSortIcon(key)}
            </button>
          ))}
        </div>
      </div>

      {pageRows.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
          No receipts match the current filters.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden sm:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Date</th>
                  <th className="text-left px-4 py-3 font-semibold">Warehouse</th>
                  <th className="text-left px-4 py-3 font-semibold">Type</th>
                  <th className="text-right px-4 py-3 font-semibold">Items</th>
                  <th className="text-right px-4 py-3 font-semibold">Savings</th>
                  <th className="text-right px-4 py-3 font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageRows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onOpenReceipt(r)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-medium tabular-nums whitespace-nowrap">
                      {r.transactionDate}
                    </td>
                    <td className="px-4 py-3 truncate max-w-[200px]">
                      {r.warehouseShortName}
                    </td>
                    <td className="px-4 py-3">
                      {r.isRefund ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                          Refund
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          Purchase
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {r.merchandiseUnitCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {r.instantSavingsCents !== 0
                        ? formatCents(r.instantSavingsCents)
                        : "—"}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                        r.isRefund ? "text-rose-600 dark:text-rose-400" : ""
                      }`}
                    >
                      {formatCents(r.totalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="sm:hidden space-y-2.5">
            {pageRows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onOpenReceipt(r)}
                className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 active:bg-slate-50 dark:active:bg-slate-800 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <span className="tabular-nums">{r.transactionDate}</span>
                      {r.isRefund && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                          Refund
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {r.warehouseShortName} · {r.merchandiseUnitCount} items
                      {r.instantSavingsCents !== 0
                        ? ` · saved ${formatCents(r.instantSavingsCents)}`
                        : ""}
                    </div>
                  </div>
                  <div
                    className={`font-bold text-base tabular-nums shrink-0 ${
                      r.isRefund ? "text-rose-600 dark:text-rose-400" : ""
                    }`}
                  >
                    {formatCents(r.totalCents)}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
