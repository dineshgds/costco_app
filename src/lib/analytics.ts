import type { FilterState, Receipt } from "../types/receipt";

export interface DashboardKpis {
  netSpendCents: number;
  grossSpendCents: number;
  refundTotalCents: number;
  refundCount: number;
  totalTrips: number;
  purchaseTrips: number;
  avgPurchaseTripCents: number;
  totalItemsPurchased: number;
  netInstantSavingsCents: number;
}

export interface MonthlyPoint {
  month: string;
  label: string;
  netSpendCents: number;
  netSpendDollars: number;
  tripCount: number;
  avgBasketCents: number;
}

export interface YearlyPoint {
  year: string;
  netSpendCents: number;
  netSpendDollars: number;
  tripCount: number;
  avgBasketCents: number;
}

export interface YoYSeriesResult {
  years: string[];
  points: Array<Record<string, string | number>>;
}

export interface TopItemRow {
  itemNumber: string;
  description: string;
  totalSpendCents: number;
  totalShelfSpendCents: number;
  totalSavingsCents: number;
  tripCount: number;
  totalUnits: number;
  lastPurchasedDate: string;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const idx = Number(m) - 1;
  const mon = MONTH_NAMES[idx] ?? m;
  return `${mon} '${y.slice(2)}`;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDateRangeForPreset(
  filter: FilterState,
  referenceDate = new Date()
): { start: string; end: string } {
  const year = referenceDate.getFullYear();
  switch (filter.datePreset) {
    case "YTD":
    case "THIS_YEAR":
      return { start: `${year}-01-01`, end: `${year}-12-31` };
    case "LAST_YEAR":
      return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31` };
    case "LAST_12M": {
      const start = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth() - 11,
        1
      );
      return { start: toIsoDate(start), end: toIsoDate(referenceDate) };
    }
    case "CUSTOM":
      return { start: filter.startDate || "", end: filter.endDate || "" };
    case "ALL":
    default:
      return { start: "", end: "" };
  }
}

export function filterReceipts(
  receipts: Receipt[],
  filter: FilterState,
  referenceDate = new Date()
): Receipt[] {
  const { start, end } = getDateRangeForPreset(filter, referenceDate);

  return receipts.filter((r) => {
    if (start && r.transactionDate < start) return false;
    if (end && r.transactionDate > end) return false;
    if (filter.warehouse && filter.warehouse !== "ALL") {
      if (r.warehouseNumber !== filter.warehouse && r.warehouseShortName !== filter.warehouse) {
        return false;
      }
    }
    if (filter.typeFilter === "PURCHASES" && r.isRefund) return false;
    if (filter.typeFilter === "REFUNDS" && !r.isRefund) return false;
    if (filter.monthFilter && !r.transactionDate.startsWith(filter.monthFilter)) {
      return false;
    }
    return true;
  });
}

export function getUniqueWarehouses(
  receipts: Receipt[]
): Array<{ value: string; label: string; count: number }> {
  const map = new Map<string, { label: string; count: number }>();
  for (const r of receipts) {
    const value = r.warehouseNumber || r.warehouseShortName;
    const label = r.warehouseShortName || r.warehouseName;
    const existing = map.get(value);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(value, { label, count: 1 });
    }
  }
  return Array.from(map.entries())
    .map(([value, info]) => ({ value, label: info.label, count: info.count }))
    .sort((a, b) => b.count - a.count);
}

export function computeKpis(receipts: Receipt[]): DashboardKpis {
  let netSpendCents = 0;
  let grossSpendCents = 0;
  let refundTotalCents = 0;
  let refundCount = 0;
  let purchaseTrips = 0;
  let totalItemsPurchased = 0;
  let netInstantSavingsCents = 0;

  for (const r of receipts) {
    netSpendCents += r.totalCents;
    netInstantSavingsCents += r.instantSavingsCents;
    totalItemsPurchased += r.merchandiseUnitCount;

    if (r.isRefund) {
      refundCount += 1;
      refundTotalCents += Math.abs(r.totalCents);
    } else {
      purchaseTrips += 1;
      grossSpendCents += r.totalCents;
    }
  }

  return {
    netSpendCents,
    grossSpendCents,
    refundTotalCents,
    refundCount,
    totalTrips: receipts.length,
    purchaseTrips,
    avgPurchaseTripCents:
      purchaseTrips > 0 ? Math.round(grossSpendCents / purchaseTrips) : 0,
    totalItemsPurchased,
    netInstantSavingsCents,
  };
}

export function computeMonthlySeries(receipts: Receipt[]): MonthlyPoint[] {
  const map = new Map<string, { netSpendCents: number; tripCount: number }>();
  for (const r of receipts) {
    const month = r.transactionDate.slice(0, 7);
    const existing = map.get(month);
    if (existing) {
      existing.netSpendCents += r.totalCents;
      existing.tripCount += 1;
    } else {
      map.set(month, { netSpendCents: r.totalCents, tripCount: 1 });
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, stats]) => ({
      month,
      label: formatMonthLabel(month),
      netSpendCents: stats.netSpendCents,
      netSpendDollars: stats.netSpendCents / 100,
      tripCount: stats.tripCount,
      avgBasketCents:
        stats.tripCount > 0 ? Math.round(stats.netSpendCents / stats.tripCount) : 0,
    }));
}

export function computeYearlySeries(receipts: Receipt[]): YearlyPoint[] {
  const map = new Map<string, { netSpendCents: number; tripCount: number }>();
  for (const r of receipts) {
    const year = r.transactionDate.slice(0, 4);
    const existing = map.get(year);
    if (existing) {
      existing.netSpendCents += r.totalCents;
      existing.tripCount += 1;
    } else {
      map.set(year, { netSpendCents: r.totalCents, tripCount: 1 });
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, stats]) => ({
      year,
      netSpendCents: stats.netSpendCents,
      netSpendDollars: stats.netSpendCents / 100,
      tripCount: stats.tripCount,
      avgBasketCents:
        stats.tripCount > 0 ? Math.round(stats.netSpendCents / stats.tripCount) : 0,
    }));
}

export function computeYoYMonthlySeries(receipts: Receipt[]): YoYSeriesResult {
  const yearSet = new Set<string>();
  const bucket = new Map<string, number>();

  for (const r of receipts) {
    const year = r.transactionDate.slice(0, 4);
    const monthNum = Number(r.transactionDate.slice(5, 7));
    if (!year || monthNum < 1 || monthNum > 12) continue;
    yearSet.add(year);
    const key = `${year}-${monthNum}`;
    bucket.set(key, (bucket.get(key) ?? 0) + r.totalCents);
  }

  const years = Array.from(yearSet).sort();
  const points = MONTH_NAMES.map((label, idx) => {
    const monthNum = idx + 1;
    const row: Record<string, string | number> = { label };
    for (const year of years) {
      const cents = bucket.get(`${year}-${monthNum}`) ?? 0;
      row[year] = cents / 100;
    }
    return row;
  });

  return { years, points };
}

export function computeTopItems(
  receipts: Receipt[],
  options?: { useNetPrice?: boolean; limit?: number }
): { bySpend: TopItemRow[]; byFrequency: TopItemRow[]; all: TopItemRow[] } {
  const useNetPrice = options?.useNetPrice ?? true;
  const limit = options?.limit ?? 12;

  interface Acc {
    itemNumber: string;
    description: string;
    totalShelfSpendCents: number;
    totalSavingsCents: number;
    totalNetSpendCents: number;
    tripIds: Set<string>;
    totalUnits: number;
    lastPurchasedDate: string;
  }

  const map = new Map<string, Acc>();

  for (const r of receipts) {
    for (const item of r.items) {
      if (item.isInstantSavings || item.isMembershipFee || item.isPriceAdjustment) {
        continue;
      }
      const key = item.itemNumber || item.itemDescription01.trim().toUpperCase();
      if (!key) continue;

      let acc = map.get(key);
      if (!acc) {
        acc = {
          itemNumber: item.itemNumber,
          description: item.itemDescription01 || item.displayDescription,
          totalShelfSpendCents: 0,
          totalSavingsCents: 0,
          totalNetSpendCents: 0,
          tripIds: new Set<string>(),
          totalUnits: 0,
          lastPurchasedDate: item.unit > 0 ? r.transactionDate.slice(0, 10) : "",
        };
        map.set(key, acc);
      }

      const dateYmd = r.transactionDate.slice(0, 10);
      acc.totalShelfSpendCents += item.amountCents;
      acc.totalSavingsCents += item.linkedSavingsCents;
      acc.totalNetSpendCents += item.netAmountCents;
      acc.totalUnits += item.unit;
      if (item.unit > 0) {
        acc.tripIds.add(r.id);
        if (!acc.lastPurchasedDate || dateYmd > acc.lastPurchasedDate) {
          acc.lastPurchasedDate = dateYmd;
          acc.description = item.itemDescription01 || acc.description;
        }
      } else if (!acc.lastPurchasedDate) {
        acc.lastPurchasedDate = dateYmd;
      }
    }
  }

  const rows: TopItemRow[] = Array.from(map.values()).map((acc) => ({
    itemNumber: acc.itemNumber,
    description: acc.description,
    totalSpendCents: useNetPrice ? acc.totalNetSpendCents : acc.totalShelfSpendCents,
    totalShelfSpendCents: acc.totalShelfSpendCents,
    totalSavingsCents: acc.totalSavingsCents,
    tripCount: acc.tripIds.size,
    totalUnits: acc.totalUnits,
    lastPurchasedDate: acc.lastPurchasedDate,
  }));

  const bySpend = rows
    .filter((r) => r.totalSpendCents > 0)
    .sort((a, b) => b.totalSpendCents - a.totalSpendCents)
    .slice(0, limit);

  const byFrequency = rows
    .filter((r) => r.tripCount > 0 && r.totalUnits > 0)
    .sort((a, b) => b.tripCount - a.tripCount || b.totalUnits - a.totalUnits)
    .slice(0, limit);

  const all = rows.filter((r) => r.tripCount > 0 && r.totalUnits > 0);

  return { bySpend, byFrequency, all };
}
