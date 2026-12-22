import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import type { Receipt } from "../types/receipt";
import { formatCents } from "../lib/money";
import { formatReceiptAsText } from "../lib/receiptText";
import { ReceiptBarcode } from "./ReceiptBarcode";

interface ReceiptDetailModalProps {
  receipt: Receipt;
  highlightLineIds?: string[];
  onClose: () => void;
}

export function ReceiptDetailModal({
  receipt,
  highlightLineIds = [],
  onClose,
}: ReceiptDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const firstMatchRef = useRef<HTMLDivElement | null>(null);
  const highlightSet = new Set(highlightLineIds);
  const firstMatchedLineId = highlightLineIds[0] ?? null;

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (firstMatchRef.current) {
      firstMatchRef.current.scrollIntoView?.({
        block: "center",
        behavior: "smooth",
      });
    }
  }, [receipt.id, firstMatchedLineId]);

  const handleCopy = async () => {
    const text = formatReceiptAsText(receipt);
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const cityStateZip = [
    receipt.warehouseAddress.city,
    receipt.warehouseAddress.state,
    receipt.warehouseAddress.postalCode,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Receipt details"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-sm truncate">
              {receipt.warehouseShortName} · {receipt.transactionDate}
            </span>
            {receipt.isRefund && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 shrink-0">
                Refund
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Text
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 font-mono text-xs sm:text-[13px]">
          <div className="text-center pb-4 border-b border-dashed border-slate-300 dark:border-slate-700">
            <div className="text-base font-bold tracking-widest">
              COSTCO WHOLESALE
            </div>
            <div className="mt-1 font-semibold">
              {receipt.warehouseName}
              {receipt.warehouseNumber ? ` #${receipt.warehouseNumber}` : ""}
            </div>
            {receipt.warehouseAddress.street && (
              <div className="text-slate-500 dark:text-slate-400">
                {receipt.warehouseAddress.street}
              </div>
            )}
            {cityStateZip && (
              <div className="text-slate-500 dark:text-slate-400">
                {cityStateZip}
              </div>
            )}
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {receipt.transactionDateTime.replace("T", " ").slice(0, 16)} ·{" "}
              {receipt.transactionType}
              {receipt.registerNumber ? ` · Reg ${receipt.registerNumber}` : ""}
              {receipt.transactionNumber ? ` · Trn ${receipt.transactionNumber}` : ""}
            </div>
          </div>

          {/* Line items */}
          <div className="py-3 space-y-1.5 border-b border-dashed border-slate-300 dark:border-slate-700">
            {receipt.items.map((item) => {
              const isHighlighted = highlightSet.has(item.id);
              const isFirstMatch = item.id === firstMatchedLineId;
              return (
                <div
                  key={item.id}
                  ref={isFirstMatch ? firstMatchRef : undefined}
                  className={`flex items-start justify-between gap-3 rounded-lg px-2 py-1 -mx-2 ${
                    isHighlighted
                      ? "bg-amber-100 dark:bg-amber-900/40 ring-1 ring-amber-400 dark:ring-amber-600"
                      : item.isInstantSavings
                        ? "text-emerald-700 dark:text-emerald-400 pl-6"
                        : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      {item.itemNumber && (
                        <span className="text-slate-400 text-[11px] tabular-nums">
                          {item.itemNumber}
                        </span>
                      )}
                      <span className={item.isInstantSavings ? "" : "font-medium"}>
                        {item.itemDescription01}
                        {!item.isInstantSavings &&
                          item.unit !== 1 &&
                          item.unit !== -1 && (
                            <span className="text-slate-500 dark:text-slate-400">
                              {" "}
                              ×{item.unit}
                            </span>
                          )}
                      </span>
                    </div>
                    {item.itemDescription02 && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.itemDescription02}
                      </div>
                    )}
                    {item.isMembershipFee && (
                      <div className="text-[10px] text-sky-600 dark:text-sky-400">
                        Membership charge
                      </div>
                    )}
                    {item.isPriceAdjustment && (
                      <div className="text-[10px] text-amber-600 dark:text-amber-400">
                        Price adjustment
                      </div>
                    )}
                  </div>
                  <div className="text-right tabular-nums whitespace-nowrap shrink-0">
                    {formatCents(item.amountCents)}
                    {item.taxFlag && (
                      <span className="ml-1 text-[10px] text-slate-400">
                        {item.taxFlag}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals */}
          <div className="py-3 space-y-1 border-b border-dashed border-slate-300 dark:border-slate-700 tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">SUBTOTAL</span>
              <span>{formatCents(receipt.subTotalCents)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">TAX</span>
              <span>{formatCents(receipt.taxCents)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-1">
              <span>TOTAL</span>
              <span>{formatCents(receipt.totalCents)}</span>
            </div>
            {receipt.instantSavingsCents !== 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold pt-1">
                <span>INSTANT SAVINGS</span>
                <span>{formatCents(receipt.instantSavingsCents)}</span>
              </div>
            )}
          </div>

          {/* Tenders */}
          {receipt.tenders.length > 0 && (
            <div className="py-3 space-y-1 border-b border-dashed border-slate-300 dark:border-slate-700 tabular-nums">
              {receipt.tenders.map((t, i) => (
                <div key={`${t.tenderTypeCode}-${i}`} className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {t.tenderDescription}
                  </span>
                  <span>{formatCents(t.amountCents)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Barcode footer */}
          <div className="pt-4 text-center text-[11px] text-slate-500 dark:text-slate-400 space-y-2">
            <div>Items (net merchandise units): {receipt.merchandiseUnitCount}</div>
            <ReceiptBarcode
              value={receipt.transactionBarcode}
              subtitle={`${receipt.warehouseShortName} · ${receipt.transactionDate}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
