import type { LineItem, Receipt } from "../types/receipt";

export interface ItemSearchResult {
  receipt: Receipt;
  matchedLines: LineItem[];
  matchedLineIds: string[];
}

export interface ItemSearchStats {
  matchCount: number;
  receiptCount: number;
  totalUnits: number;
  totalNetSpendCents: number;
  totalShelfSpendCents: number;
  mostRecentDate: string | null;
  minUnitPriceCents: number | null;
  maxUnitPriceCents: number | null;
}

export interface ItemSearchResponse {
  query: string;
  tokens: string[];
  results: ItemSearchResult[];
  stats: ItemSearchStats;
}

export function tokenizeQuery(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function searchReceiptsByItem(
  receipts: Receipt[],
  query: string
): ItemSearchResponse {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return {
      query,
      tokens,
      results: [],
      stats: {
        matchCount: 0,
        receiptCount: 0,
        totalUnits: 0,
        totalNetSpendCents: 0,
        totalShelfSpendCents: 0,
        mostRecentDate: null,
        minUnitPriceCents: null,
        maxUnitPriceCents: null,
      },
    };
  }

  const results: ItemSearchResult[] = [];
  let matchCount = 0;
  let totalUnits = 0;
  let totalNetSpendCents = 0;
  let totalShelfSpendCents = 0;
  let mostRecentDate: string | null = null;
  let minUnitPriceCents: number | null = null;
  let maxUnitPriceCents: number | null = null;

  for (const receipt of receipts) {
    const matchedLines: LineItem[] = [];
    for (const item of receipt.items) {
      // Standalone instant-savings lines are attached to their parent item.
      if (item.isInstantSavings) continue;
      const haystack = `${item.itemNumber} ${item.itemDescription01} ${
        item.itemDescription02 ?? ""
      }`.toLowerCase();
      if (tokens.every((token) => haystack.includes(token))) {
        matchedLines.push(item);
      }
    }

    if (matchedLines.length > 0) {
      results.push({
        receipt,
        matchedLines,
        matchedLineIds: matchedLines.map((l) => l.id),
      });

      matchCount += matchedLines.length;
      if (!mostRecentDate || receipt.transactionDate > mostRecentDate) {
        mostRecentDate = receipt.transactionDate;
      }

      for (const line of matchedLines) {
        totalUnits += line.unit;
        totalShelfSpendCents += line.amountCents;
        totalNetSpendCents += line.netAmountCents;
        if (line.unit > 0 && line.unitPriceCents !== undefined) {
          if (minUnitPriceCents === null || line.unitPriceCents < minUnitPriceCents) {
            minUnitPriceCents = line.unitPriceCents;
          }
          if (maxUnitPriceCents === null || line.unitPriceCents > maxUnitPriceCents) {
            maxUnitPriceCents = line.unitPriceCents;
          }
        }
      }
    }
  }

  results.sort((a, b) =>
    b.receipt.transactionDateTime.localeCompare(a.receipt.transactionDateTime)
  );

  return {
    query,
    tokens,
    results,
    stats: {
      matchCount,
      receiptCount: results.length,
      totalUnits,
      totalNetSpendCents,
      totalShelfSpendCents,
      mostRecentDate,
      minUnitPriceCents,
      maxUnitPriceCents,
    },
  };
}
