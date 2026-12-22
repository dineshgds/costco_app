// Synthetic anonymized dataset in authentic download_costco_receipts.js raw array format.
// Zero real personal data — safe for public repositories, demos, and automated tests.

interface RawItem {
  itemNumber: string;
  itemDescription01: string;
  itemDescription02: string | null;
  itemIdentifier: string | null;
  unit: number;
  amount: number;
  taxFlag: string | null;
}

interface RawTender {
  tenderTypeCode: string;
  tenderDescription: string;
  amountTender: number;
}

interface RawReceipt {
  warehouseName: string;
  documentType: string;
  transactionDateTime: string;
  transactionDate: string;
  warehouseNumber: number;
  warehouseShortName: string;
  registerNumber: number;
  transactionNumber: number;
  transactionType: string;
  transactionBarcode: string;
  total: number;
  warehouseAddress1: string;
  warehouseCity: string;
  warehouseState: string;
  warehouseCountry: string;
  warehousePostalCode: string;
  totalItemCount: number;
  subTotal: number;
  taxes: number;
  instantSavings: number;
  itemArray: RawItem[];
  tenderArray: RawTender[];
  couponArray: Array<{ upcnumberCoupon: string; amountCoupon: null }>;
}

const WAREHOUSES = {
  westside: {
    warehouseNumber: 401,
    warehouseName: "WESTSIDE",
    warehouseShortName: "WESTSIDE",
    warehouseAddress1: "1200 MARKET BLVD",
    warehouseCity: "SPRINGFIELD",
    warehouseState: "IL",
    warehouseCountry: "US",
    warehousePostalCode: "62701",
  },
  northgate: {
    warehouseNumber: 402,
    warehouseName: "NORTHGATE",
    warehouseShortName: "NORTHGATE",
    warehouseAddress1: "8500 PARKWAY DR",
    warehouseCity: "SPRINGFIELD",
    warehouseState: "IL",
    warehouseCountry: "US",
    warehousePostalCode: "62704",
  },
  lakeview: {
    warehouseNumber: 403,
    warehouseName: "LAKEVIEW",
    warehouseShortName: "LAKEVIEW",
    warehouseAddress1: "330 HARBOR WAY",
    warehouseCity: "DECATUR",
    warehouseState: "IL",
    warehouseCountry: "US",
    warehousePostalCode: "62521",
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeReceipt(
  wh: (typeof WAREHOUSES)["westside"],
  date: string,
  time: string,
  reg: number,
  txn: number,
  transactionType: "Sales" | "Refund",
  items: Array<[string, string, string | null, string | null, number, number, string | null]>,
  tenderDesc = "VISA",
  reportedCountOverride?: number
): RawReceipt {
  const itemArray: RawItem[] = items.map(
    ([itemNumber, d1, d2, ident, unit, amount, taxFlag]) => ({
      itemNumber,
      itemDescription01: d1,
      itemDescription02: d2,
      itemIdentifier: ident,
      unit,
      amount,
      taxFlag,
    })
  );
  const subTotal = round2(itemArray.reduce((acc, i) => acc + i.amount, 0));
  const taxable = itemArray
    .filter((i) => i.taxFlag === "Y")
    .reduce((acc, i) => acc + i.amount, 0);
  const taxes = round2(taxable * 0.0825);
  const total = round2(subTotal + taxes);
  const instantSavings = round2(
    -itemArray
      .filter((i) => i.itemDescription01.startsWith("/"))
      .reduce((acc, i) => acc + i.amount, 0)
  );
  const coupons = itemArray
    .filter((i) => i.itemDescription01.startsWith("/"))
    .map((i) => ({ upcnumberCoupon: `210000${i.itemNumber}0`, amountCoupon: null as null }));
  const nonSlashCount = itemArray
    .filter((i) => !i.itemDescription01.startsWith("/"))
    .reduce((acc, i) => acc + i.unit, 0);

  return {
    ...wh,
    documentType: "WarehouseReceiptDetail",
    transactionDateTime: `${date}T${time}:00`,
    transactionDate: date,
    registerNumber: reg,
    transactionNumber: txn,
    transactionType,
    transactionBarcode: `21${wh.warehouseNumber}${String(reg).padStart(3, "0")}${String(txn).padStart(4, "0")}${date.replace(/-/g, "").slice(2)}${time.replace(":", "")}`,
    total,
    totalItemCount: reportedCountOverride ?? nonSlashCount,
    subTotal,
    taxes,
    instantSavings,
    itemArray,
    tenderArray: [
      {
        tenderTypeCode: tenderDesc === "RTC Whse Purchase" ? "056" : "061",
        tenderDescription: tenderDesc,
        amountTender: total,
      },
    ],
    couponArray: coupons,
  };
}

export const SAMPLE_RECEIPTS: RawReceipt[] = [
  makeReceipt(WAREHOUSES.westside, "2024-02-10", "11:15", 104, 101, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 21.99, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.49, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 21.49, "Y"],
    ["401200", "/774102", null, null, -1, -4.0, null],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2024-03-22", "14:40", 112, 202, "Sales", [
    ["882104", "KS ORG SALSA", "2 X 38OZ", "E", 1, 9.79, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 2, 11.78, "N"],
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 18.99, "N"],
    ["401555", "/ 904110", null, null, -1, -5.0, null],
    ["311200", "LAUNDRY DETRGNT", "152 LOADS", null, 1, 19.99, "Y"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2024-04-18", "18:05", 201, 305, "Sales", [
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.29, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["551908", "KS AVOCADO OIL", "1L BOTTLE", "E", 1, 12.99, "N"],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 11.49, "N"],
  ]),
  makeReceipt(WAREHOUSES.lakeview, "2024-05-11", "10:20", 102, 412, "Sales", [
    ["1620922", "AUTO BATTERY", "GROUP 51R", null, 1, 123.99, "Y"],
    ["8499", "IL BATTERY FEE/1620922", null, null, 1, 3.0, "N"],
    ["8498", "BATTERY CORE FEE/1620922", null, null, 1, 15.0, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.49, "N"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2024-05-12", "13:10", 204, 419, "Sales", [
    ["8498", "BATTERY DISP REFND/", null, null, -1, -15.0, "N"],
  ], "VISA", 0),
  makeReceipt(WAREHOUSES.northgate, "2024-06-29", "16:30", 108, 501, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 22.99, "N"],
    ["309941", "DARK TRUFFLES", "BELGIAN 500G", null, 1, 13.99, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 5.89, "N"],
    ["402011", "/ TRUFFLES", null, null, -1, -3.5, null],
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 21.49, "Y"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2024-08-14", "17:45", 101, 610, "Sales", [
    ["100001", "EXEC GS UPGR", "MEMBERSHIP", null, 1, 65.0, "N"],
  ], "VISA", 0),
  makeReceipt(WAREHOUSES.westside, "2024-08-14", "17:52", 105, 611, "Sales", [
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.69, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 19.49, "N"],
    ["657187", "CETAPHIL CREAM", "20OZ + 16OZ", null, 1, 19.99, "Y"],
    ["402399", "/657187", null, null, -1, -5.0, null],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2024-10-05", "12:15", 114, 722, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 23.49, "N"],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 11.79, "N"],
    ["812304", "FLEECE PULLOVER", "MENS M", null, 1, 18.99, "Y"],
    ["403001", "/812304", null, null, -1, -4.0, null],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 5.99, "N"],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2024-10-12", "11:02", 205, 730, "Refund", [
    ["812304", "FLEECE PULLOVER", "MENS M", null, -1, -18.99, "Y"],
    ["403001", "/812304", null, null, 1, 4.0, null],
  ], "RTC Whse Purchase"),
  makeReceipt(WAREHOUSES.westside, "2024-12-07", "15:20", 109, 841, "Sales", [
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 2, 11.58, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 21.99, "Y"],
    ["311200", "LAUNDRY DETRGNT", "152 LOADS", null, 1, 20.49, "Y"],
    ["403410", "/311200", null, null, -1, -4.5, null],
    ["882104", "KS ORG SALSA", "2 X 38OZ", "E", 1, 9.99, "N"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2025-01-19", "11:30", 103, 110, "Sales", [
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 19.99, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 5.99, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.99, "N"],
    ["551908", "KS AVOCADO OIL", "1L BOTTLE", "E", 1, 13.49, "N"],
    ["657187", "CETAPHIL CREAM", "20OZ + 16OZ", null, 1, 19.99, "Y"],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2025-02-28", "18:10", 107, 214, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 24.49, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["951002", "AIR FRYER 6QT", "DIGITAL", null, 1, 59.99, "Y"],
    ["404120", "/951002", null, null, -1, -15.0, null],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 11.99, "N"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2025-04-06", "13:55", 106, 319, "Sales", [
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 21.99, "Y"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.89, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 5.99, "N"],
    ["951002", "AIR FRYER 6QT", "PRICE ADJ", null, 0, -5.0, "Y"],
  ]),
  makeReceipt(WAREHOUSES.lakeview, "2025-05-24", "10:45", 101, 405, "Sales", [
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 2, 39.98, "N"],
    ["404501", "/904110", null, null, -1, -8.0, null],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["882104", "KS ORG SALSA", "2 X 38OZ", "E", 1, 10.29, "N"],
    ["311200", "LAUNDRY DETRGNT", "152 LOADS", null, 1, 20.49, "Y"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2025-07-13", "14:25", 110, 512, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 24.99, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.79, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 6.19, "N"],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 12.29, "N"],
    ["551908", "KS AVOCADO OIL", "1L BOTTLE", "E", 1, 13.99, "N"],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2025-09-01", "11:08", 111, 608, "Sales", [
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 22.49, "Y"],
    ["405112", "/774102", null, null, -1, -4.5, null],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["657187", "CETAPHIL CREAM", "20OZ + 16OZ", null, 1, 20.49, "Y"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2025-11-22", "16:15", 104, 711, "Sales", [
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 20.49, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.89, "N"],
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 24.99, "N"],
    ["405900", "/123456", null, null, -1, -5.0, null],
    ["882104", "KS ORG SALSA", "2 X 38OZ", "E", 1, 10.49, "N"],
  ]),
  makeReceipt(WAREHOUSES.northgate, "2026-01-17", "10:50", 108, 102, "Sales", [
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 2, 12.38, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.99, "N"],
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 22.99, "Y"],
    ["311200", "LAUNDRY DETRGNT", "152 LOADS", null, 1, 20.99, "Y"],
    ["406020", "/311200", null, null, -1, -4.0, null],
  ]),
  makeReceipt(WAREHOUSES.westside, "2026-03-08", "15:05", 102, 220, "Sales", [
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 20.99, "N"],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 12.49, "N"],
    ["551908", "KS AVOCADO OIL", "1L BOTTLE", "E", 1, 13.99, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["406410", "/904110", null, null, -1, -5.0, null],
  ]),
  makeReceipt(WAREHOUSES.westside, "2026-05-16", "12:30", 103, 315, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 25.49, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.99, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 6.19, "N"],
    ["657187", "CETAPHIL CREAM", "20OZ + 16OZ", null, 1, 20.99, "Y"],
    ["406800", "/657187", null, null, -1, -5.0, null],
  ]),
  makeReceipt(WAREHOUSES.westside, "2026-06-02", "17:15", 206, 330, "Refund", [
    ["551908", "KS AVOCADO OIL", "1L BOTTLE", "E", -1, -13.99, "N"],
  ], "RTC Whse Purchase"),
  makeReceipt(WAREHOUSES.northgate, "2026-08-23", "11:40", 112, 418, "Sales", [
    ["774102", "KS BATH TISSUE", "30 ROLLS", "E", 1, 22.99, "Y"],
    ["904110", "COFFEE BEANS", "WHOLE BEAN 2.5LB", null, 1, 20.99, "N"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
    ["882104", "KS ORG SALSA", "2 X 38OZ", "E", 1, 10.49, "N"],
    ["637598", "KS CAGE FREE", "24CT EGGS", "E", 1, 5.99, "N"],
  ]),
  makeReceipt(WAREHOUSES.westside, "2026-11-14", "13:20", 105, 550, "Sales", [
    ["123456", "KS ORG EVOO 2L", "OLIVE OIL", "E", 1, 25.99, "N"],
    ["1956023", "KS GREEK YOGURT", "48OZ PLAIN", "E", 1, 6.29, "N"],
    ["284601", "KS ALMONDS 3LB", "RAW WHOLE", "E", 1, 12.79, "N"],
    ["407200", "/123456", null, null, -1, -6.0, null],
    ["311200", "LAUNDRY DETRGNT", "152 LOADS", null, 1, 21.49, "Y"],
    ["493211", "ROTISSERIE CHKN", "HOT DELI", "E", 1, 4.99, "N"],
  ]),
];
