// @vitest-environment node
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeCompressedPayload } from "../../src/lib/bookmarklet";
import {
  APP_URL,
  COSTCO_URL,
  MAX_FRAGMENT_CHARS,
  RECEIPTS_QUERY,
  buildImportUrl,
  bytesToBase64Url,
  dedupeReceipts,
  encodeCompressedPayload,
  inPageFetchReceipts,
} from "../syncCore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extensionDir = path.resolve(__dirname, "..");

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buf.subarray(0, 8).equals(pngSig)).toBe(true);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  };
}

function compileSelfContainedFn() {
  return new Function(`return (${inPageFetchReceipts.toString()})`)() as typeof inPageFetchReceipts;
}

describe("extension/manifest.json", () => {
  it("has valid MV3 structure, permissions, gecko settings, and existing PNG icons", () => {
    const manifestPath = path.join(extensionDir, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("Costco Receipt Explorer Sync");
    expect(manifest.version).toBe("1.0.0");
    expect(manifest.description).toBe(
      "One-click local sync of your Costco in-warehouse receipts into Costco Receipt Explorer. No data leaves your browser."
    );
    expect(manifest.permissions).toEqual(["activeTab", "scripting"]);
    expect(manifest.host_permissions).toEqual([
      "https://www.costco.com/*",
      "https://ecom-api.costco.com/*",
    ]);

    expect(manifest.action).toMatchObject({
      default_popup: "popup.html",
      default_title: "Sync Costco Receipts",
    });

    expect(manifest.browser_specific_settings).toEqual({
      gecko: {
        id: "costco-receipt-explorer@dineshgds.github.io",
        strict_min_version: "109.0",
      },
      gecko_android: {
        strict_min_version: "120.0",
      },
    });

    for (const iconMap of [manifest.icons, manifest.action.default_icon]) {
      for (const sizeKey of ["16", "48", "128"]) {
        const relPath = iconMap[sizeKey];
        expect(typeof relPath).toBe("string");
        const absPath = path.join(extensionDir, relPath);
        expect(existsSync(absPath)).toBe(true);
        const dims = readPngDimensions(absPath);
        const expected = Number(sizeKey);
        expect(dims).toEqual({ width: expected, height: expected });
      }
    }
  });
});

describe("syncCore constants and query privacy", () => {
  it("exports expected URLs and fragment limit", () => {
    expect(APP_URL).toBe("https://dineshgds.github.io/costco_app/");
    expect(COSTCO_URL).toBe("https://www.costco.com/");
    expect(MAX_FRAGMENT_CHARS).toBe(1_500_000);
  });

  it("includes required receipt fields and omits sensitive account fields", () => {
    const requiredFields = [
      "warehouseName",
      "warehouseShortName",
      "documentType",
      "transactionDateTime",
      "transactionDate",
      "warehouseNumber",
      "registerNumber",
      "transactionNumber",
      "transactionType",
      "transactionBarcode",
      "total",
      "subTotal",
      "taxes",
      "instantSavings",
      "totalItemCount",
      "warehouseAddress1",
      "warehouseCity",
      "warehouseState",
      "warehousePostalCode",
      "itemArray",
      "itemNumber",
      "itemDescription01",
      "itemDescription02",
      "itemIdentifier",
      "unit",
      "amount",
      "taxFlag",
      "tenderArray",
      "tenderTypeCode",
      "tenderDescription",
      "amountTender",
      "couponArray",
      "upcnumberCoupon",
    ];

    for (const field of requiredFields) {
      expect(RECEIPTS_QUERY).toContain(field);
    }

    expect(RECEIPTS_QUERY).not.toContain("membershipNumber");
    expect(RECEIPTS_QUERY).not.toContain("displayAccountNumber");
  });

  it("dedupes receipts by transactionBarcode while preserving receipts without one", () => {
    const result = dedupeReceipts([
      { transactionBarcode: "111", total: 10 },
      { transactionBarcode: "222", total: 20 },
      { transactionBarcode: "111", total: 10 },
      { transactionBarcode: " 222 ", total: 20 },
      { total: 30 },
      { transactionBarcode: "", total: 40 },
    ]);

    expect(result).toHaveLength(4);
    expect(result.map((r) => r.total)).toEqual([10, 20, 30, 40]);
  });
});

describe("inPageFetchReceipts (self-contained MV3 injection)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns NOT_SIGNED_IN when idToken or clientID is missing", async () => {
    const injected = compileSelfContainedFn();
    const fetchMock = vi.fn();

    vi.stubGlobal("localStorage", createMemoryStorage());
    vi.stubGlobal("fetch", fetchMock);

    const missingBoth = await injected(RECEIPTS_QUERY, 10);
    expect(missingBoth).toEqual({ ok: false, reason: "NOT_SIGNED_IN" });

    vi.stubGlobal("localStorage", createMemoryStorage({ idToken: "tok" }));
    const missingClient = await injected(RECEIPTS_QUERY, 10);
    expect(missingClient).toEqual({ ok: false, reason: "NOT_SIGNED_IN" });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches year chunks, stops after 2 consecutive empty years, and dedupes barcodes", async () => {
    const injected = compileSelfContainedFn();

    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({
        idToken: "secret-jwt",
        clientID: "client-123",
      })
    );

    const r1 = { transactionBarcode: "BC-001", total: 42.5 };
    const r2 = { transactionBarcode: "BC-002", total: 18.0 };
    const r1Dup = { transactionBarcode: "BC-001", total: 42.5 };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { receiptsWithCounts: { receipts: [r1, r2, r1Dup] } },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { receiptsWithCounts: { receipts: [] } },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: { receiptsWithCounts: { receipts: [] } },
        }),
      });

    vi.stubGlobal("fetch", fetchMock);

    const result = await injected(RECEIPTS_QUERY, 10);
    expect(result).toEqual({
      ok: true,
      receipts: [r1, r2],
      yearsChecked: 3,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      "costco-x-authorization": "Bearer secret-jwt",
      "costco-x-wcs-clientid": "client-123",
      "client-identifier": "481b1aec-aa3b-454b-b81b-48187e28f205",
      "costco.env": "ecom",
      "costco.service": "restOrders",
    });

    const parsedBody = JSON.parse(init.body);
    expect(parsedBody.query).toBe(RECEIPTS_QUERY);
    expect(parsedBody.variables.startDate).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(parsedBody.variables.endDate).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(parsedBody.variables.documentType).toBe("all");
    expect(parsedBody.variables.documentSubType).toBe("all");
  });

  it("returns API_ERROR on non-OK HTTP responses", async () => {
    const injected = compileSelfContainedFn();
    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({ idToken: "tok", clientID: "cid" })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({ ok: false, status: 401 })
    );

    const result = await injected(RECEIPTS_QUERY, 5);
    expect(result).toEqual({
      ok: false,
      reason: "API_ERROR",
      message: "Costco API returned HTTP 401.",
    });
  });

  it("returns API_ERROR on GraphQL errors", async () => {
    const injected = compileSelfContainedFn();
    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({ idToken: "tok", clientID: "cid" })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          errors: [{ message: "Token expired" }],
        }),
      })
    );

    const result = await injected(RECEIPTS_QUERY, 5);
    expect(result).toEqual({
      ok: false,
      reason: "API_ERROR",
      message: "Token expired",
    });
  });
});

describe("payload encoding and import URL round-trip", () => {
  it("encodes base64url safely for buffers larger than 32KB", () => {
    const bytes = new Uint8Array(70_000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = i & 0xff;
    const encoded = bytesToBase64Url(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(encoded.length).toBeGreaterThan(90_000);
  });

  it("round-trips through buildImportUrl and decodeCompressedPayload", async () => {
    const sample = [
      {
        transactionBarcode: "999888777",
        warehouseName: "SUNNYVALE",
        transactionDate: "2026-11-15",
        total: 123.45,
        itemArray: [
          {
            itemNumber: "12345",
            itemDescription01: "KS OLIVE OIL",
            unit: 1,
            amount: 21.99,
          },
        ],
      },
    ];
    const jsonText = JSON.stringify(sample);
    const encoded = await encodeCompressedPayload(jsonText);
    const importUrl = buildImportUrl(APP_URL, encoded);

    expect(importUrl.startsWith(`${APP_URL}#import=`)).toBe(true);
    const hashPayload = importUrl.slice(`${APP_URL}#import=`.length);
    const decoded = await decodeCompressedPayload(hashPayload);
    expect(JSON.parse(decoded)).toEqual(sample);
  });
});
