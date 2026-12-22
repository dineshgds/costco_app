import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCostcoJson } from "../parser";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("parseCostcoJson", () => {
  it("parses raw array format and strips sensitive fields", () => {
    const raw = [
      {
        warehouseName: "TEST WHSE",
        documentType: "WarehouseReceiptDetail",
        transactionDateTime: "2026-01-10T12:34:00",
        transactionDate: "2026-01-10",
        warehouseNumber: 123,
        warehouseShortName: "TEST",
        transactionType: "Sales",
        transactionBarcode: "BC-001",
        subTotal: 20.0,
        taxes: 1.65,
        total: 21.65,
        instantSavings: 5.0,
        totalItemCount: 1,
        membershipNumber: "111999888777",
        itemArray: [
          {
            itemNumber: "1695155",
            itemDescription01: "CETAPHIL CRM",
            unit: 1,
            amount: 25.0,
            taxFlag: "Y",
          },
          {
            itemNumber: "404645",
            itemDescription01: "/1695155",
            unit: -1,
            amount: -5.0,
            taxFlag: null,
          },
        ],
        tenderArray: [
          {
            tenderTypeCode: "061",
            tenderDescription: "VISA",
            amountTender: 21.65,
            displayAccountNumber: "XXXX1234",
          },
        ],
        couponArray: [{ upcnumberCoupon: "2100004046450", amountCoupon: null }],
      },
    ];

    const res = parseCostcoJson(raw);
    expect(res.malformedCount).toBe(0);
    expect(res.receipts).toHaveLength(1);

    const r = res.receipts[0];
    expect(r.id).toBe("BC-001");
    expect(r.subTotalCents).toBe(2000);
    expect(r.taxCents).toBe(165);
    expect(r.totalCents).toBe(2165);
    expect(r.instantSavingsCents).toBe(500); // not double-counted with couponArray
    expect(r.isRefund).toBe(false);
    expect(r.transactionDateTime).toBe("2026-01-10T12:34:00");

    // Sensitive fields omitted
    expect("membershipNumber" in r).toBe(false);
    expect("displayAccountNumber" in r.tenders[0]).toBe(false);

    // Discount line linked to parent
    expect(r.items[0].isInstantSavings).toBe(false);
    expect(r.items[0].linkedSavingsCents).toBe(-500);
    expect(r.items[0].netAmountCents).toBe(2000);
    expect(r.items[1].isInstantSavings).toBe(true);
    expect(r.items[1].linkedLineId).toBe(r.items[0].id);
    expect(r.items[1].linkedItemNumber).toBe("1695155");
  });

  it("supports GraphQL receiptsWithCounts wrapper and receipts wrapper", () => {
    const sample = SAMPLE_RECEIPTS.slice(0, 2);
    const gqlRes = parseCostcoJson({
      data: { receiptsWithCounts: { receipts: sample } },
    });
    expect(gqlRes.receipts).toHaveLength(2);

    const simpleRes = parseCostcoJson({ receipts: sample });
    expect(simpleRes.receipts).toHaveLength(2);
  });

  it("supports App Backup round-trip format", () => {
    const parsed = parseCostcoJson(SAMPLE_RECEIPTS.slice(0, 3));
    const backup = {
      version: 1,
      source: "costco_app",
      exportedAt: "2026-12-22T00:00:00Z",
      receipts: parsed.receipts,
    };
    const roundTrip = parseCostcoJson(backup);
    expect(roundTrip.isAppBackup).toBe(true);
    expect(roundTrip.receipts).toHaveLength(3);
    expect(roundTrip.receipts[0].totalCents).toBe(parsed.receipts[0].totalCents);
  });

  it("links non-adjacent SKU and / NAME instant savings accurately", () => {
    const raw = [
      {
        warehouseName: "WHSE",
        transactionDate: "2026-05-01",
        transactionType: "Sales",
        transactionBarcode: "BC-LINK",
        subTotal: 25.0,
        taxes: 0,
        total: 25.0,
        instantSavings: 6.5,
        itemArray: [
          { itemNumber: "111", itemDescription01: "DARK TRUFFLES", unit: 1, amount: 15.0 },
          { itemNumber: "222", itemDescription01: "PAPER TOWELS", unit: 1, amount: 16.5 },
          { itemNumber: "901", itemDescription01: "/   111", unit: -1, amount: -3.0 },
          { itemNumber: "902", itemDescription01: "/ TRUFFLES", unit: -1, amount: -3.5 },
        ],
      },
    ];
    const r = parseCostcoJson(raw).receipts[0];
    expect(r.items[0].linkedSavingsCents).toBe(-650);
    expect(r.items[0].netAmountCents).toBe(850);
    expect(r.items[1].linkedSavingsCents).toBe(0);
    expect(r.items[2].linkedLineId).toBe(r.items[0].id);
    expect(r.items[3].linkedLineId).toBe(r.items[0].id);
  });

  it("does NOT treat middle/trailing slash battery fees as instant savings", () => {
    const raw = [
      {
        warehouseName: "WHSE",
        transactionDate: "2026-05-11",
        transactionType: "Sales",
        transactionBarcode: "BC-BAT",
        subTotal: 126.99,
        taxes: 0,
        total: 126.99,
        instantSavings: 0,
        itemArray: [
          { itemNumber: "1620922", itemDescription01: "GR 51R STD", unit: 1, amount: 123.99 },
          { itemNumber: "8499", itemDescription01: "TX BATTERY FEE/1620922", unit: 1, amount: 3.0 },
          { itemNumber: "8498", itemDescription01: "BATTERY CORE FEE/1620922", unit: 1, amount: 15.0 },
          { itemNumber: "8498", itemDescription01: "BATTERY DISP REFND/", unit: -1, amount: -15.0 },
        ],
      },
    ];
    const r = parseCostcoJson(raw).receipts[0];
    expect(r.items.every((i) => !i.isInstantSavings)).toBe(true);
    expect(r.instantSavingsCents).toBe(0);
  });

  it("handles refund clawbacks, negative-total Sales, unit=0 price adj, and membership fees", () => {
    const raw = [
      {
        warehouseName: "WHSE",
        transactionDate: "2026-02-01",
        transactionType: "Refund",
        transactionBarcode: "BC-REF",
        subTotal: -9.99,
        taxes: -0.82,
        total: -10.81,
        instantSavings: -3.0,
        itemArray: [
          { itemNumber: "1905322", itemDescription01: "FLEECE ZIP", unit: -1, amount: -12.99 },
          { itemNumber: "4001", itemDescription01: "/1905322", unit: 1, amount: 3.0 },
        ],
      },
      {
        warehouseName: "WHSE",
        transactionDate: "2026-02-02",
        transactionType: "Sales",
        transactionBarcode: "BC-NEG-SALE",
        subTotal: -11.79,
        taxes: 0,
        total: -11.79,
        instantSavings: 0,
        itemArray: [
          { itemNumber: "284601", itemDescription01: "KS ALMONDS", unit: -1, amount: -11.79 },
        ],
      },
      {
        warehouseName: "WHSE",
        transactionDate: "2026-02-03",
        transactionType: "Sales",
        transactionBarcode: "BC-ADJ",
        subTotal: 60.0,
        taxes: 0,
        total: 60.0,
        totalItemCount: 0,
        itemArray: [
          { itemNumber: "1001", itemDescription01: "EXEC GS UPGR", unit: 1, amount: 65.0 },
          { itemNumber: "2002", itemDescription01: "SHIRT", unit: 0, amount: -5.0 },
        ],
      },
    ];

    const res = parseCostcoJson(raw);
    expect(res.receipts[0].isRefund).toBe(true);
    expect(res.receipts[0].instantSavingsCents).toBe(-300);
    expect(res.receipts[0].items[0].linkedSavingsCents).toBe(300);
    expect(res.receipts[0].items[0].netAmountCents).toBe(-999);

    expect(res.receipts[1].isRefund).toBe(true);

    expect(res.receipts[2].items[0].isMembershipFee).toBe(true);
    expect(res.receipts[2].items[1].isPriceAdjustment).toBe(true);
    expect(res.receipts[2].merchandiseUnitCount).toBe(0);
  });

  it("ignores malformed entries and throws on invalid top-level shape", () => {
    const res = parseCostcoJson([
      null,
      { noDate: true },
      { transactionDate: "2026-01-01", total: 10 },
    ]);
    expect(res.malformedCount).toBe(2);
    expect(res.receipts).toHaveLength(1);
    expect(() => parseCostcoJson({ foo: "bar" })).toThrow(/Unrecognized JSON format/);
  });

  // Guarded local-only verification against the user's real sample export when present.
  const localSamplePath = path.resolve(
    process.cwd(),
    "sample/costco-2026-12-22T20_39_33.903Z.json"
  );
  it.skipIf(!fs.existsSync(localSamplePath))(
    "parses local real 208-receipt sample cleanly with exact cent math",
    () => {
      const raw = JSON.parse(fs.readFileSync(localSamplePath, "utf8"));
      const res = parseCostcoJson(raw);
      expect(res.malformedCount).toBe(0);
      expect(res.receipts).toHaveLength(208);

      for (const r of res.receipts) {
        const itemsSum = r.items.reduce((acc, i) => acc + i.amountCents, 0);
        expect(itemsSum).toBe(r.subTotalCents);
        expect(r.subTotalCents + r.taxCents).toBe(r.totalCents);
        const slashSum = r.items
          .filter((i) => i.isInstantSavings)
          .reduce((acc, i) => acc + i.amountCents, 0);
        expect(-slashSum || 0).toBe(r.instantSavingsCents);
        expect("membershipNumber" in r).toBe(false);
        for (const t of r.tenders) {
          expect("displayAccountNumber" in t).toBe(false);
        }
      }
      expect(res.receipts.filter((r) => r.isRefund)).toHaveLength(18);
    }
  );
});
