import { describe, expect, it } from "vitest";
import {
  computeKpis,
  computeMonthlySeries,
  computeTopItems,
  computeYearlySeries,
  computeYoYMonthlySeries,
  filterReceipts,
} from "../analytics";
import { formatCents, toCents } from "../money";
import { parseCostcoJson } from "../parser";
import { DEFAULT_FILTER } from "../../types/receipt";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("money & analytics", () => {
  it("performs exact integer-cent arithmetic without floating-point drift", () => {
    expect(toCents(0.1) + toCents(0.2)).toBe(30);
    expect(formatCents(toCents(0.1) + toCents(0.2))).toBe("$0.30");
    expect(formatCents(-1081)).toBe("-$10.81");
    expect(formatCents(500, { showSign: true })).toBe("+$5.00");
    expect(toCents("19.99")).toBe(1999);
    expect(toCents(null)).toBe(0);
  });

  it("computes KPIs separating gross spend, refunds, and net instant savings", () => {
    const receipts = parseCostcoJson([
      {
        warehouseName: "WHSE",
        transactionDate: "2026-01-10",
        transactionType: "Sales",
        transactionBarcode: "P1",
        subTotal: 45.0,
        taxes: 0,
        total: 45.0,
        instantSavings: 5.0,
        itemArray: [
          { itemNumber: "1", itemDescription01: "ITEM A", unit: 2, amount: 50.0 },
          { itemNumber: "9", itemDescription01: "/1", unit: -1, amount: -5.0 },
        ],
      },
      {
        warehouseName: "WHSE",
        transactionDate: "2026-01-12",
        transactionType: "Refund",
        transactionBarcode: "R1",
        subTotal: -20.0,
        taxes: 0,
        total: -20.0,
        instantSavings: -2.0,
        itemArray: [
          { itemNumber: "1", itemDescription01: "ITEM A", unit: -1, amount: -22.0 },
          { itemNumber: "9", itemDescription01: "/1", unit: 1, amount: 2.0 },
        ],
      },
    ]).receipts;

    const kpis = computeKpis(receipts);
    expect(kpis.grossSpendCents).toBe(4500);
    expect(kpis.refundTotalCents).toBe(2000);
    expect(kpis.refundCount).toBe(1);
    expect(kpis.netSpendCents).toBe(2500);
    expect(kpis.totalTrips).toBe(2);
    expect(kpis.purchaseTrips).toBe(1);
    expect(kpis.avgPurchaseTripCents).toBe(4500);
    expect(kpis.totalItemsPurchased).toBe(1);
    expect(kpis.netInstantSavingsCents).toBe(300); // $5 saved - $2 clawback
  });

  it("excludes discount lines, membership fees, and price adjustments from Top Items", () => {
    const receipts = parseCostcoJson(SAMPLE_RECEIPTS).receipts;
    const { bySpend, byFrequency } = computeTopItems(receipts, {
      useNetPrice: true,
      limit: 50,
    });

    const skus = new Set([...bySpend, ...byFrequency].map((r) => r.itemNumber));
    expect(skus.has("401200")).toBe(false); // instant savings
    expect(skus.has("100001")).toBe(false); // EXEC GS UPGR
    expect(bySpend.every((r) => !r.description.startsWith("/"))).toBe(true);

    // Shelf total >= net total when discounts apply to positive items
    const evoo = bySpend.find((r) => r.itemNumber === "123456");
    expect(evoo).toBeDefined();
    expect(evoo!.totalSpendCents).toBeLessThan(evoo!.totalShelfSpendCents);
  });

  it("builds monthly, yearly, YoY series and respects filters", () => {
    const receipts = parseCostcoJson(SAMPLE_RECEIPTS).receipts;
    const monthly = computeMonthlySeries(receipts);
    const yearly = computeYearlySeries(receipts);
    const yoy = computeYoYMonthlySeries(receipts);

    expect(yearly.map((y) => y.year)).toEqual(["2024", "2025", "2026"]);
    expect(monthly.length).toBeGreaterThan(10);
    expect(yoy.points).toHaveLength(12);

    const onlyRefunds = filterReceipts(receipts, {
      ...DEFAULT_FILTER,
      typeFilter: "REFUNDS",
    });
    expect(onlyRefunds.length).toBe(3); // 2 Refund + 1 negative-total Sales battery return
    expect(onlyRefunds.every((r) => r.isRefund)).toBe(true);

    const feb2025 = filterReceipts(receipts, {
      ...DEFAULT_FILTER,
      monthFilter: "2025-02",
    });
    expect(feb2025.every((r) => r.transactionDate.startsWith("2025-02"))).toBe(true);
  });
});
