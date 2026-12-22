import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { Receipt } from "../types/receipt";
import { searchReceiptsByItem } from "../lib/search";
import { formatCents } from "../lib/money";

interface ItemSearchViewProps {
  receipts: Receipt[];
  query: string;
  onQueryChange: (q: string) => void;
  focusSignal: number;
  onOpenReceipt: (receipt: Receipt, highlightLineIds: string[]) => void;
}

export function ItemSearchView({
  receipts,
  query,
  onQueryChange,
  focusSignal,
  onOpenReceipt,
}: ItemSearchViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState(query);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (focusSignal > 0) {
      inputRef.current?.focus();
    }
  }, [focusSignal]);

  const response = useMemo(
    () => searchReceiptsByItem(receipts, debouncedQuery),
    [receipts, debouncedQuery]
  );

  const hasQuery = debouncedQuery.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by item name or SKU (e.g. olive oil, 637598, ks yogurt)..."
            className="w-full h-12 pl-11 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#0060a9]/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Supports multi-word, case-insensitive, any-order matching and partial or
          exact Costco item numbers.
        </div>
      </div>

      {!hasQuery && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <Search className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <div className="font-semibold text-sm">Look up any past purchase</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Start typing an item keyword or item number to find every matching
            receipt, prices paid, and linked instant savings.
          </p>
        </div>
      )}

      {hasQuery && response.results.length === 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <div className="font-semibold text-sm">
            No items matched &ldquo;{debouncedQuery}&rdquo;
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try fewer keywords or a shorter item number.
          </p>
          <button
            type="button"
            onClick={() => onQueryChange("")}
            className="mt-3 inline-flex items-center px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            Clear search
          </button>
        </div>
      )}

      {hasQuery && response.results.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">
                Matches
              </div>
              <div className="text-lg font-bold tabular-nums">
                {response.stats.receiptCount}{" "}
                <span className="text-xs font-normal text-slate-500">
                  {response.stats.receiptCount === 1 ? "receipt" : "receipts"}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {response.stats.totalUnits} net units
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">
                Net Spend
              </div>
              <div className="text-lg font-bold tabular-nums">
                {formatCents(response.stats.totalNetSpendCents)}
              </div>
              {response.stats.totalShelfSpendCents !==
                response.stats.totalNetSpendCents && (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                  Shelf {formatCents(response.stats.totalShelfSpendCents)}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">
                Most Recent
              </div>
              <div className="text-lg font-bold tabular-nums">
                {response.stats.mostRecentDate ?? "—"}
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">
                Unit Price Range
              </div>
              <div className="text-base sm:text-lg font-bold tabular-nums">
                {response.stats.minUnitPriceCents !== null &&
                response.stats.maxUnitPriceCents !== null
                  ? response.stats.minUnitPriceCents ===
                    response.stats.maxUnitPriceCents
                    ? formatCents(response.stats.minUnitPriceCents)
                    : `${formatCents(response.stats.minUnitPriceCents)}–${formatCents(
                        response.stats.maxUnitPriceCents
                      )}`
                  : "—"}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {response.results.map(({ receipt, matchedLines, matchedLineIds }) => (
              <button
                key={receipt.id}
                type="button"
                onClick={() => onOpenReceipt(receipt, matchedLineIds)}
                className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0060a9] dark:hover:border-sky-500 p-4 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm tabular-nums">
                      {receipt.transactionDate}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate">
                      {receipt.warehouseShortName}
                    </span>
                    {receipt.isRefund && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                        Refund
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Receipt total:{" "}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatCents(receipt.totalCents)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-1.5">
                  {matchedLines.map((line) => (
                    <li
                      key={line.id}
                      className="flex items-start justify-between gap-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {line.displayDescription}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          #{line.itemNumber || "—"} · Qty {line.unit}
                          {line.linkedSavingsCents !== 0 && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              {" "}
                              · Instant savings{" "}
                              {formatCents(line.linkedSavingsCents)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-sm font-semibold">
                          {formatCents(line.netAmountCents)}
                        </div>
                        {line.linkedSavingsCents !== 0 && (
                          <div className="text-[11px] text-slate-400 line-through">
                            {formatCents(line.amountCents)}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
