import type {
  AppBackupFile,
  Coupon,
  LineItem,
  Receipt,
  ReceiptType,
  Tender,
  TransactionType,
} from "../types/receipt";
import { toCents } from "./money";

export interface ParseResult {
  receipts: Receipt[];
  malformedCount: number;
  errors: string[];
  isAppBackup: boolean;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function asOptionalString(value: unknown): string | undefined {
  const s = asString(value);
  return s ? s : undefined;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function detectReceiptType(raw: Record<string, unknown>): ReceiptType {
  const doc = asString(raw.documentType || raw.receiptType).toLowerCase();
  if (doc.includes("gas") || doc.includes("fuel")) return "GAS";
  if (doc.includes("carwash") || doc.includes("car_wash") || doc.includes("car wash")) {
    return "CAR_WASH";
  }
  if (doc.includes("foodcourt") || doc.includes("food_court") || doc.includes("food court")) {
    return "FOOD_COURT";
  }
  if (doc.includes("online") || doc.includes("orderdetail")) return "ONLINE";
  if (doc.includes("warehouse") || doc === "") return "WAREHOUSE";
  return "OTHER";
}

function detectTransactionType(raw: Record<string, unknown>): TransactionType {
  const t = asString(raw.transactionType).toLowerCase();
  if (t.includes("refund") || t.includes("return")) return "REFUND";
  if (t.includes("sale")) return "SALES";
  return "OTHER";
}

function isMembershipDescription(desc: string): boolean {
  return /EXEC\s*GS|MEMBERSHIP|GOLD\s*STAR|EXEC\s*UPGR/i.test(desc);
}

function buildFallbackId(raw: Record<string, unknown>, index: number): string {
  const parts = [
    asString(raw.warehouseNumber),
    asString(raw.registerNumber),
    asString(raw.transactionNumber),
    asString(raw.transactionDateTime || raw.transactionDate),
    String(toCents(raw.total)),
  ];
  const key = parts.filter(Boolean).join("-");
  return key || `receipt-${index}`;
}

function isAppBackupObject(input: unknown): input is AppBackupFile {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return (
    obj.source === "costco_app" &&
    obj.version === 1 &&
    Array.isArray(obj.receipts)
  );
}

function validateNormalizedReceipt(raw: unknown): Receipt | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !r.id.trim()) return null;
  if (typeof r.transactionDate !== "string" || !r.transactionDate.trim()) return null;
  if (!Array.isArray(r.items)) return null;

  return {
    id: r.id,
    transactionBarcode: asString(r.transactionBarcode) || r.id,
    transactionDateTime: asString(r.transactionDateTime) || r.transactionDate,
    transactionDate: r.transactionDate.slice(0, 10),
    receiptType: (asString(r.receiptType) as ReceiptType) || "WAREHOUSE",
    transactionType: (asString(r.transactionType) as TransactionType) || "SALES",
    isRefund: Boolean(r.isRefund),
    warehouseNumber: asString(r.warehouseNumber),
    warehouseName: asString(r.warehouseName) || "Unknown Warehouse",
    warehouseShortName:
      asString(r.warehouseShortName) || asString(r.warehouseName) || "Unknown",
    warehouseAddress:
      r.warehouseAddress && typeof r.warehouseAddress === "object"
        ? {
            street: asOptionalString((r.warehouseAddress as Record<string, unknown>).street),
            city: asOptionalString((r.warehouseAddress as Record<string, unknown>).city),
            state: asOptionalString((r.warehouseAddress as Record<string, unknown>).state),
            postalCode: asOptionalString(
              (r.warehouseAddress as Record<string, unknown>).postalCode
            ),
            country: asOptionalString((r.warehouseAddress as Record<string, unknown>).country),
          }
        : {},
    registerNumber: asOptionalString(r.registerNumber),
    transactionNumber: asOptionalString(r.transactionNumber),
    operatorNumber: asOptionalString(r.operatorNumber),
    subTotalCents: typeof r.subTotalCents === "number" ? Math.round(r.subTotalCents) : 0,
    taxCents: typeof r.taxCents === "number" ? Math.round(r.taxCents) : 0,
    instantSavingsCents:
      typeof r.instantSavingsCents === "number" ? Math.round(r.instantSavingsCents) : 0,
    totalCents: typeof r.totalCents === "number" ? Math.round(r.totalCents) : 0,
    reportedItemCount: asNumber(r.reportedItemCount, 0),
    merchandiseUnitCount: asNumber(r.merchandiseUnitCount, 0),
    items: (r.items as unknown[]).map((it, idx) => {
      const item = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
      const desc01 = asString(item.itemDescription01);
      const desc02 = asOptionalString(item.itemDescription02);
      return {
        id: asString(item.id) || `${r.id}#${idx}`,
        receiptId: r.id as string,
        lineIndex: typeof item.lineIndex === "number" ? item.lineIndex : idx,
        itemNumber: asString(item.itemNumber),
        itemDescription01: desc01,
        itemDescription02: desc02,
        displayDescription:
          asString(item.displayDescription) || (desc02 ? `${desc01} ${desc02}` : desc01),
        itemIdentifier: asOptionalString(item.itemIdentifier),
        unit: asNumber(item.unit, 0),
        unitPriceCents:
          typeof item.unitPriceCents === "number" ? Math.round(item.unitPriceCents) : undefined,
        amountCents: typeof item.amountCents === "number" ? Math.round(item.amountCents) : 0,
        linkedSavingsCents:
          typeof item.linkedSavingsCents === "number" ? Math.round(item.linkedSavingsCents) : 0,
        netAmountCents:
          typeof item.netAmountCents === "number"
            ? Math.round(item.netAmountCents)
            : typeof item.amountCents === "number"
              ? Math.round(item.amountCents)
              : 0,
        isInstantSavings: Boolean(item.isInstantSavings),
        isPriceAdjustment: Boolean(item.isPriceAdjustment),
        isMembershipFee: Boolean(item.isMembershipFee),
        linkedItemNumber: asOptionalString(item.linkedItemNumber),
        linkedLineId: asOptionalString(item.linkedLineId),
        taxFlag: asOptionalString(item.taxFlag),
      };
    }),
    tenders: Array.isArray(r.tenders)
      ? (r.tenders as unknown[]).map((t) => {
          const td = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
          return {
            tenderTypeCode: asString(td.tenderTypeCode),
            tenderDescription: asString(td.tenderDescription) || "Other",
            amountCents: typeof td.amountCents === "number" ? Math.round(td.amountCents) : 0,
          };
        })
      : [],
    coupons: Array.isArray(r.coupons)
      ? (r.coupons as unknown[])
          .map((c) => {
            const cp = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
            const upc = asString(cp.upcnumberCoupon);
            return upc ? { upcnumberCoupon: upc } : null;
          })
          .filter((c): c is Coupon => c !== null)
      : [],
  };
}

function normalizeRawReceipt(rawInput: unknown, index: number): Receipt | null {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return null;
  }
  const raw = rawInput as Record<string, unknown>;

  const transactionDateTimeRaw = asString(raw.transactionDateTime);
  const transactionDateRaw = asString(raw.transactionDate) || transactionDateTimeRaw.slice(0, 10);
  if (!transactionDateRaw || !/^\d{4}-\d{2}-\d{2}/.test(transactionDateRaw)) {
    return null;
  }
  const transactionDate = transactionDateRaw.slice(0, 10);
  const transactionDateTime = transactionDateTimeRaw || `${transactionDate}T00:00:00`;

  const barcode = asString(raw.transactionBarcode);
  const id = barcode || buildFallbackId(raw, index);

  const transactionType = detectTransactionType(raw);
  const subTotalCents = toCents(raw.subTotal);
  const taxCents = toCents(raw.taxes ?? raw.taxAmount);
  const totalCents = toCents(raw.total);
  const hasReportedInstantSavings =
    raw.instantSavings !== undefined && raw.instantSavings !== null;
  const hasReportedItemCount =
    raw.totalItemCount !== undefined && raw.totalItemCount !== null;
  const reportedItemCount = asNumber(raw.totalItemCount, 0);

  const rawItems = Array.isArray(raw.itemArray) ? raw.itemArray : [];
  const items: LineItem[] = rawItems.map((entry, lineIndex) => {
    const item = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const desc01 = asString(item.itemDescription01);
    const desc02 = asOptionalString(item.itemDescription02);
    const displayDescription = desc02 ? `${desc01} ${desc02}` : desc01;
    const amountCents = toCents(item.amount);
    const unit = asNumber(item.unit, 0);
    // Verified rule: ONLY a leading "/" marks an instant-savings offset line.
    // Lines like "TX BATTERY FEE/1620922" or "BATTERY DISP REFND/" are NOT discounts.
    const isInstantSavings = desc01.trimStart().startsWith("/");
    const isPriceAdjustment = !isInstantSavings && unit === 0 && amountCents < 0;
    const isMembershipFee =
      !isInstantSavings &&
      (isMembershipDescription(desc01) ||
        (hasReportedItemCount &&
          reportedItemCount === 0 &&
          rawItems.length === 1 &&
          amountCents > 0));

    const unitPriceCents =
      !isInstantSavings && unit !== 0 ? Math.round(amountCents / unit) : undefined;

    return {
      id: `${id}#${lineIndex}`,
      receiptId: id,
      lineIndex,
      itemNumber: asString(item.itemNumber),
      itemDescription01: desc01,
      itemDescription02: desc02,
      displayDescription,
      itemIdentifier: asOptionalString(item.itemIdentifier),
      unit,
      unitPriceCents,
      amountCents,
      linkedSavingsCents: 0,
      netAmountCents: amountCents,
      isInstantSavings,
      isPriceAdjustment,
      isMembershipFee,
      taxFlag: asOptionalString(item.taxFlag),
    };
  });

  // Link instant-savings slash lines to their parent merchandise item.
  for (let i = 0; i < items.length; i++) {
    const line = items[i];
    if (!line.isInstantSavings) continue;

    const ref = line.itemDescription01.trimStart().slice(1).trim();
    let parent: LineItem | undefined;

    if (ref && /^\d+$/.test(ref)) {
      // Prefer nearest preceding non-discount line with matching itemNumber.
      for (let j = i - 1; j >= 0; j--) {
        if (!items[j].isInstantSavings && items[j].itemNumber === ref) {
          parent = items[j];
          break;
        }
      }
      // Fallback: match itemNumber anywhere else in the receipt.
      if (!parent) {
        parent = items.find((candidate) => !candidate.isInstantSavings && candidate.itemNumber === ref);
      }
    } else if (ref) {
      const refLower = ref.toLowerCase();
      for (let j = i - 1; j >= 0; j--) {
        const candidate = items[j];
        if (
          !candidate.isInstantSavings &&
          (candidate.itemDescription01.toLowerCase().includes(refLower) ||
            candidate.displayDescription.toLowerCase().includes(refLower))
        ) {
          parent = candidate;
          break;
        }
      }
    }

    // Final fallback: nearest preceding non-discount line.
    if (!parent) {
      for (let j = i - 1; j >= 0; j--) {
        if (!items[j].isInstantSavings) {
          parent = items[j];
          break;
        }
      }
    }

    if (parent) {
      line.linkedLineId = parent.id;
      line.linkedItemNumber = parent.itemNumber;
      parent.linkedSavingsCents += line.amountCents;
      parent.netAmountCents = parent.amountCents + parent.linkedSavingsCents;
    } else if (ref && /^\d+$/.test(ref)) {
      line.linkedItemNumber = ref;
    }
  }

  // Derive instant savings total from slash lines if omitted; never double-count couponArray.
  const slashSumCents = items
    .filter((l) => l.isInstantSavings)
    .reduce((acc, l) => acc + l.amountCents, 0);
  const instantSavingsCents = hasReportedInstantSavings
    ? toCents(raw.instantSavings) || 0
    : raw.instantSavingsTotal !== undefined && raw.instantSavingsTotal !== null
      ? toCents(raw.instantSavingsTotal) || 0
      : -slashSumCents || 0;

  const merchandiseUnitCount = items
    .filter((l) => !l.isInstantSavings && !l.isMembershipFee && !l.isPriceAdjustment)
    .reduce((acc, l) => acc + l.unit, 0);

  // Strip displayAccountNumber intentionally for privacy.
  const rawTenders = Array.isArray(raw.tenderArray) ? raw.tenderArray : [];
  const tenders: Tender[] = rawTenders
    .filter((t) => t && typeof t === "object")
    .map((entry) => {
      const t = entry as Record<string, unknown>;
      return {
        tenderTypeCode: asString(t.tenderTypeCode),
        tenderDescription: asString(t.tenderDescription) || "Other",
        amountCents: toCents(t.amountTender),
      };
    });

  // couponArray is metadata only (no dollar amounts in verified schema).
  const rawCoupons = Array.isArray(raw.couponArray) ? raw.couponArray : [];
  const coupons: Coupon[] = rawCoupons
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const c = entry as Record<string, unknown>;
      const upc = asString(c.upcnumberCoupon);
      return upc ? { upcnumberCoupon: upc } : null;
    })
    .filter((c): c is Coupon => c !== null);

  const warehouseName = asString(raw.warehouseName) || "Unknown Warehouse";
  const warehouseShortName = asString(raw.warehouseShortName) || warehouseName;

  // Strip membershipNumber intentionally for privacy.
  return {
    id,
    transactionBarcode: barcode || id,
    transactionDateTime,
    transactionDate,
    receiptType: detectReceiptType(raw),
    transactionType,
    isRefund: transactionType === "REFUND" || totalCents < 0,
    warehouseNumber: asString(raw.warehouseNumber),
    warehouseName,
    warehouseShortName,
    warehouseAddress: {
      street: asOptionalString(raw.warehouseAddress1),
      city: asOptionalString(raw.warehouseCity),
      state: asOptionalString(raw.warehouseState),
      postalCode: asOptionalString(raw.warehousePostalCode),
      country: asOptionalString(raw.warehouseCountry),
    },
    registerNumber: asOptionalString(raw.registerNumber),
    transactionNumber: asOptionalString(raw.transactionNumber),
    operatorNumber: asOptionalString(raw.operatorNumber),
    subTotalCents,
    taxCents,
    instantSavingsCents,
    totalCents,
    reportedItemCount,
    merchandiseUnitCount,
    items,
    tenders,
    coupons,
  };
}

function extractRawArray(input: unknown): { items: unknown[]; isAppBackup: boolean } {
  if (Array.isArray(input)) {
    return { items: input, isAppBackup: false };
  }
  if (isAppBackupObject(input)) {
    return { items: input.receipts, isAppBackup: true };
  }
  if (input && typeof input === "object") {
    const obj = input as Record<string, unknown>;
    const data = obj.data as Record<string, unknown> | undefined;
    const rwc = data?.receiptsWithCounts as Record<string, unknown> | undefined;
    if (rwc && Array.isArray(rwc.receipts)) {
      return { items: rwc.receipts, isAppBackup: false };
    }
    if (Array.isArray(obj.receipts)) {
      return { items: obj.receipts, isAppBackup: false };
    }
  }
  throw new Error(
    "Unrecognized JSON format. Expected a raw receipt array (download_costco_receipts.js), a receiptsWithCounts GraphQL wrapper, or a Costco Receipt Explorer backup file."
  );
}

/**
 * Parses raw Costco receipt JSON (raw array, GraphQL wrapper, or app backup).
 */
export function parseCostcoJson(input: unknown): ParseResult {
  const { items, isAppBackup } = extractRawArray(input);
  const receipts: Receipt[] = [];
  const errors: string[] = [];
  let malformedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const parsed = isAppBackup
      ? validateNormalizedReceipt(items[i])
      : normalizeRawReceipt(items[i], i);
    if (!parsed) {
      malformedCount++;
      if (errors.length < 10) {
        errors.push(`Skipped malformed receipt entry at index ${i}.`);
      }
      continue;
    }
    receipts.push(parsed);
  }

  return { receipts, malformedCount, errors, isAppBackup };
}
