import { describe, expect, it } from "vitest";
import { searchReceiptsByItem } from "../search";
import { parseCostcoJson } from "../parser";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("searchReceiptsByItem", () => {
  const receipts = parseCostcoJson(SAMPLE_RECEIPTS).receipts;

  it("matches multi-token queries case-insensitively in any order", () => {
    const res = searchReceiptsByItem(receipts, "evoo ks");
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.stats.totalUnits).toBe(res.results.length);
    expect(res.stats.totalNetSpendCents).toBeLessThan(res.stats.totalShelfSpendCents);
    expect(res.stats.mostRecentDate).toBe("2026-11-14");
    expect(res.stats.minUnitPriceCents).toBe(2199);
    expect(res.stats.maxUnitPriceCents).toBe(2599);
  });

  it("matches exact and partial item numbers", () => {
    const exact = searchReceiptsByItem(receipts, "637598");
    expect(exact.results.length).toBeGreaterThan(5);
    for (const r of exact.results) {
      expect(r.matchedLineIds.length).toBe(r.matchedLines.length);
      expect(r.matchedLines.every((l) => l.itemNumber === "637598")).toBe(true);
    }

    const partial = searchReceiptsByItem(receipts, "6375");
    expect(partial.results.length).toBe(exact.results.length);
  });

  it("excludes standalone instant-savings slash lines from matches", () => {
    const res = searchReceiptsByItem(receipts, "/123456");
    expect(res.results).toHaveLength(0);
  });

  it("returns empty stats for blank query", () => {
    const res = searchReceiptsByItem(receipts, "   ");
    expect(res.results).toHaveLength(0);
    expect(res.stats.matchCount).toBe(0);
    expect(res.stats.minUnitPriceCents).toBeNull();
  });
});
