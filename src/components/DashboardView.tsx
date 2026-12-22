import { useMemo } from "react";
import type { Receipt } from "../types/receipt";
import { computeKpis } from "../lib/analytics";
import { formatCents } from "../lib/money";
import { SpendingChart } from "./SpendingChart";
import { TopItemsCard } from "./TopItemsCard";

interface DashboardViewProps {
  receipts: Receipt[];
  onSelectMonth: (month: string) => void;
  onInspectItem: (query: string) => void;
}

export function DashboardView({
  receipts,
  onSelectMonth,
  onInspectItem,
}: DashboardViewProps) {
  const kpis = useMemo(() => computeKpis(receipts), [receipts]);

  const cards = [
    {
      label: "Total Net Spend",
      value: formatCents(kpis.netSpendCents),
      sub:
        kpis.refundTotalCents > 0
          ? `Gross ${formatCents(kpis.grossSpendCents)}`
          : "All in-warehouse receipts",
    },
    {
      label: "Total Trips",
      value: String(kpis.totalTrips),
      sub: `${kpis.purchaseTrips} purchases${
        kpis.refundCount > 0 ? ` · ${kpis.refundCount} refunds` : ""
      }`,
    },
    {
      label: "Avg per Trip",
      value: formatCents(kpis.avgPurchaseTripCents),
      sub: "Purchases only",
    },
    {
      label: "Items Purchased",
      value: String(kpis.totalItemsPurchased),
      sub: "Net merchandise units",
    },
    {
      label: "Instant Savings",
      value: formatCents(kpis.netInstantSavingsCents),
      sub: "Net of refund clawbacks",
      accent: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Total Refunds",
      value: formatCents(kpis.refundTotalCents),
      sub: `${kpis.refundCount} ${kpis.refundCount === 1 ? "receipt" : "receipts"}`,
      accent:
        kpis.refundTotalCents > 0
          ? "text-rose-600 dark:text-rose-400"
          : undefined,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div
              className={`mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums ${
                card.accent ?? ""
              }`}
            >
              {card.value}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {card.sub}
            </div>
          </div>
        ))}
      </div>

      <SpendingChart receipts={receipts} onSelectMonth={onSelectMonth} />
      <TopItemsCard receipts={receipts} onInspectItem={onInspectItem} />
    </div>
  );
}
