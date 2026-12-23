// @ts-check

/** @type {string} */
export const APP_URL = "https://dineshgds.github.io/costco_app/";

/** @type {string} */
export const COSTCO_URL = "https://www.costco.com/";

/** @type {number} */
export const MAX_FRAGMENT_CHARS = 1_500_000;

/**
 * GraphQL query for Costco warehouse receipts.
 * Intentionally omits sensitive account identifiers for user privacy.
 * @type {string}
 */
export const RECEIPTS_QUERY = `
  query ($startDate: String!, $endDate: String!, $documentType: String!, $documentSubType: String!) {
    receiptsWithCounts(
      startDate: $startDate
      endDate: $endDate
      documentType: $documentType
      documentSubType: $documentSubType
    ) {
      receipts {
        warehouseName
        warehouseShortName
        documentType
        transactionDateTime
        transactionDate
        warehouseNumber
        registerNumber
        transactionNumber
        transactionType
        transactionBarcode
        total
        subTotal
        taxes
        instantSavings
        totalItemCount
        warehouseAddress1
        warehouseCity
        warehouseState
        warehousePostalCode
        itemArray {
          itemNumber
          itemDescription01
          itemDescription02
          itemIdentifier
          unit
          amount
          taxFlag
        }
        tenderArray {
          tenderTypeCode
          tenderDescription
          amountTender
        }
        couponArray {
          upcnumberCoupon
        }
      }
    }
  }
`;

/**
 * @typedef {Record<string, unknown> & { transactionBarcode?: string | null }} RawReceipt
 */

/**
 * @typedef {{ ok: true, receipts: RawReceipt[], yearsChecked: number }} FetchReceiptsSuccess
 * @typedef {{ ok: false, reason: 'NOT_SIGNED_IN' | 'API_ERROR', message?: string }} FetchReceiptsFailure
 * @typedef {FetchReceiptsSuccess | FetchReceiptsFailure} FetchReceiptsResult
 */

/**
 * Deduplicate receipts by `transactionBarcode`. Receipts without a barcode are kept.
 * @param {RawReceipt[]} receipts
 * @returns {RawReceipt[]}
 */
export function dedupeReceipts(receipts) {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {RawReceipt[]} */
  const unique = [];

  for (const receipt of receipts) {
    const key =
      typeof receipt?.transactionBarcode === "string"
        ? receipt.transactionBarcode.trim()
        : "";
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    unique.push(receipt);
  }

  return unique;
}

/**
 * Convert raw bytes to URL-safe base64 without padding using 32KB chunks.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function bytesToBase64Url(bytes) {
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk))
    );
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Gzip-compress a JSON string and encode it as URL-safe base64.
 * @param {string} jsonText
 * @returns {Promise<string>}
 */
export async function encodeCompressedPayload(jsonText) {
  if (typeof CompressionStream === "undefined") {
    throw new Error("CompressionStream('gzip') is not supported in this browser.");
  }
  const stream = new Blob([jsonText])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const compressed = await new Response(stream).arrayBuffer();
  return bytesToBase64Url(new Uint8Array(compressed));
}

/**
 * Build the Costco Receipt Explorer import URL with the compressed payload in the hash fragment.
 * Hash fragments are never sent to the server.
 * @param {string} appUrl
 * @param {string} encoded
 * @returns {string}
 */
export function buildImportUrl(appUrl, encoded) {
  return `${appUrl}#import=${encoded}`;
}

/**
 * Self-contained function injected into the active `costco.com` tab via
 * `scripting.executeScript`. Must NOT reference any outer variables or helpers.
 *
 * @param {string} query
 * @param {number} [maxYears=10]
 * @returns {Promise<FetchReceiptsResult>}
 */
export async function inPageFetchReceipts(query, maxYears = 10) {
  const idToken = localStorage.getItem("idToken");
  const clientID = localStorage.getItem("clientID");

  if (!idToken || !clientID) {
    return { ok: false, reason: "NOT_SIGNED_IN" };
  }

  const endpoint = "https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql";
  const dayMs = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const pad2 = (/** @type {number} */ value) => String(value).padStart(2, "0");
  const formatDate = (/** @type {Date} */ date) =>
    `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())}/${date.getFullYear()}`;

  /** @type {Set<string>} */
  const seenBarcodes = new Set();
  /** @type {RawReceipt[]} */
  const receipts = [];
  let emptyStreak = 0;
  let yearsChecked = 0;

  try {
    for (let y = 0; y < maxYears; y++) {
      const endDate = formatDate(new Date(now - y * 365 * dayMs));
      const startDate = formatDate(new Date(now - (y * 365 + 364) * dayMs));

      yearsChecked = y + 1;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "costco-x-authorization": `Bearer ${idToken}`,
          "costco-x-wcs-clientid": clientID,
          "client-identifier": "481b1aec-aa3b-454b-b81b-48187e28f205",
          "costco.env": "ecom",
          "costco.service": "restOrders",
        },
        body: JSON.stringify({
          query,
          variables: {
            startDate,
            endDate,
            documentType: "all",
            documentSubType: "all",
          },
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          reason: "API_ERROR",
          message: `Costco API returned HTTP ${response.status}.`,
        };
      }

      const payload = await response.json();
      if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
        const firstMessage =
          typeof payload.errors[0]?.message === "string"
            ? payload.errors[0].message
            : "GraphQL query failed.";
        return {
          ok: false,
          reason: "API_ERROR",
          message: firstMessage,
        };
      }

      const batch = payload?.data?.receiptsWithCounts?.receipts;
      const list = Array.isArray(batch) ? batch : [];

      for (const item of list) {
        const barcode =
          typeof item?.transactionBarcode === "string"
            ? item.transactionBarcode.trim()
            : "";
        if (barcode) {
          if (seenBarcodes.has(barcode)) continue;
          seenBarcodes.add(barcode);
        }
        receipts.push(item);
      }

      if (list.length > 0) {
        emptyStreak = 0;
      } else {
        emptyStreak += 1;
        if (emptyStreak >= 2) break;
      }
    }

    return { ok: true, receipts, yearsChecked };
  } catch (error) {
    return {
      ok: false,
      reason: "API_ERROR",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
