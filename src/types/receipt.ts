export type ReceiptType =
  | "WAREHOUSE"
  | "GAS"
  | "CAR_WASH"
  | "FOOD_COURT"
  | "ONLINE"
  | "OTHER";

export type TransactionType = "SALES" | "REFUND" | "OTHER";

export interface LineItem {
  id: string;
  receiptId: string;
  lineIndex: number;
  itemNumber: string;
  itemDescription01: string;
  itemDescription02?: string;
  displayDescription: string;
  itemIdentifier?: string;
  unit: number;
  unitPriceCents?: number;
  amountCents: number;
  linkedSavingsCents: number;
  netAmountCents: number;
  isInstantSavings: boolean;
  isPriceAdjustment: boolean;
  isMembershipFee: boolean;
  linkedItemNumber?: string;
  linkedLineId?: string;
  taxFlag?: string;
}

export interface Tender {
  tenderTypeCode: string;
  tenderDescription: string;
  amountCents: number;
}

export interface Coupon {
  upcnumberCoupon: string;
}

export interface WarehouseAddress {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface Receipt {
  id: string;
  transactionBarcode: string;
  transactionDateTime: string;
  transactionDate: string;
  receiptType: ReceiptType;
  transactionType: TransactionType;
  isRefund: boolean;
  warehouseNumber: string;
  warehouseName: string;
  warehouseShortName: string;
  warehouseAddress: WarehouseAddress;
  registerNumber?: string;
  transactionNumber?: string;
  operatorNumber?: string;
  subTotalCents: number;
  taxCents: number;
  instantSavingsCents: number;
  totalCents: number;
  reportedItemCount: number;
  merchandiseUnitCount: number;
  items: LineItem[];
  tenders: Tender[];
  coupons: Coupon[];
}

export interface ImportSummary {
  totalFound: number;
  added: number;
  skippedDuplicates: number;
  malformedCount: number;
  errors: string[];
  sourceLabel?: string;
}

export type DatePreset =
  | "ALL"
  | "YTD"
  | "LAST_12M"
  | "THIS_YEAR"
  | "LAST_YEAR"
  | "CUSTOM";

export type ReceiptTypeFilter = "ALL" | "PURCHASES" | "REFUNDS";

export interface FilterState {
  datePreset: DatePreset;
  startDate: string;
  endDate: string;
  warehouse: string;
  typeFilter: ReceiptTypeFilter;
  monthFilter: string | null;
}

export const DEFAULT_FILTER: FilterState = {
  datePreset: "ALL",
  startDate: "",
  endDate: "",
  warehouse: "ALL",
  typeFilter: "ALL",
  monthFilter: null,
};

export interface AppBackupFile {
  version: 1;
  source: "costco_app";
  exportedAt: string;
  receipts: Receipt[];
}
