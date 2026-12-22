export const MAX_FRAGMENT_CHARS = 1_500_000;

export function bytesToBase64Url(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let bin = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(b64u: string): Uint8Array<ArrayBuffer> {
  const clean = b64u.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = clean + "=".repeat(padLen);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function encodeCompressedPayload(jsonText: string): Promise<string> {
  if (typeof CompressionStream === "undefined") {
    throw new Error("CompressionStream('gzip') is not supported in this browser.");
  }
  const stream = new Blob([jsonText])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const ab = await new Response(stream).arrayBuffer();
  return bytesToBase64Url(new Uint8Array(ab));
}

export async function decodeCompressedPayload(encoded: string): Promise<string> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("DecompressionStream('gzip') is not supported in this browser.");
  }
  const bytes = base64UrlToBytes(encoded);
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

export function buildBookmarkletSource(targetUrl: string): string {
  const fn = async function (DEST: string, MAX_LEN: number) {
    const boxId = "__costco_sync_overlay__";
    function showBox(
      title: string,
      body: string | string[],
      actions?: Array<{
        label: string;
        onClick?: () => void;
        href?: string;
        primary?: boolean;
      }>
    ) {
      let el = document.getElementById(boxId);
      if (!el) {
        el = document.createElement("div");
        el.id = boxId;
        el.style.cssText =
          "position:fixed;top:12px;left:12px;right:12px;z-index:2147483647;" +
          "background:#0f172a;color:#f8fafc;padding:12px 14px;border-radius:12px;" +
          "font:14px/1.4 -apple-system,sans-serif;" +
          "box-shadow:0 12px 30px rgba(0,0,0,.45);max-height:70vh;overflow:auto;";
        document.body.appendChild(el);
      }
      el.innerHTML = "";
      const h = document.createElement("div");
      h.style.cssText = "font-weight:700;margin-bottom:6px;font-size:15px;";
      h.textContent = title;
      el.appendChild(h);
      const lines = Array.isArray(body) ? body : [body];
      lines.forEach(function (line) {
        const p = document.createElement("div");
        p.style.cssText = "word-break:break-word;margin-bottom:6px;";
        p.textContent = line;
        el?.appendChild(p);
      });
      const row = document.createElement("div");
      row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;";
      (actions || []).forEach(function (a) {
        if (a.href) {
          const link = document.createElement("a");
          link.href = a.href;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = a.label;
          link.style.cssText =
            "display:inline-block;text-decoration:none;padding:9px 14px;border-radius:8px;" +
            (a.primary
              ? "border:1px solid #0060a9;background:#0060a9;color:#fff;"
              : "border:1px solid #334155;background:#1e293b;color:#f8fafc;") +
            "font-weight:600;cursor:pointer;";
          row.appendChild(link);
        } else {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = a.label;
          b.style.cssText =
            "padding:8px 12px;border-radius:8px;" +
            (a.primary
              ? "border:1px solid #0060a9;background:#0060a9;color:#fff;"
              : "border:1px solid #334155;background:#1e293b;color:#f8fafc;") +
            "font-weight:600;cursor:pointer;";
          if (a.onClick) b.onclick = a.onClick;
          row.appendChild(b);
        }
      });
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "Close";
      close.style.cssText =
        "padding:8px 12px;border-radius:8px;border:1px solid #334155;" +
        "background:transparent;color:#cbd5e1;cursor:pointer;margin-left:auto;";
      close.onclick = function () {
        el?.remove();
      };
      row.appendChild(close);
      el.appendChild(row);
    }

    function fmtDate(d: Date) {
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return mm + "/" + dd + "/" + d.getFullYear();
    }

    function toB64Url(bytes: Uint8Array) {
      const chunk = 0x8000;
      let bin = "";
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
      }
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    function downloadJson(text: string) {
      const blob = new Blob([text], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "costco-receipts.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }

    function findKeyNames() {
      const found: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (/token|client/i.test(k)) found.push(k);
      }
      return found;
    }

    try {
      showBox("Costco Sync", "Starting sync...");
      const idToken = localStorage.getItem("idToken");
      const clientID = localStorage.getItem("clientID");
      if (!idToken || !clientID) {
        const missing: string[] = [];
        if (!idToken) missing.push("idToken");
        if (!clientID) missing.push("clientID");
        const keys = findKeyNames();
        showBox("Costco Sync - Not Signed In", [
          "Missing localStorage keys: " + missing.join(", ") + ".",
          "Make sure you are signed in on costco.com.",
          "Matching key names found: " + (keys.length ? keys.join(", ") : "(none)"),
        ]);
        return;
      }

      const query =
        "query receiptsWithCounts($startDate: String!, $endDate: String!, $documentType: String!, $documentSubType: String!) {" +
        " receiptsWithCounts(startDate: $startDate, endDate: $endDate, documentType: $documentType, documentSubType: $documentSubType) {" +
        " receipts {" +
        " warehouseName warehouseShortName documentType transactionDateTime transactionDate" +
        " warehouseNumber registerNumber transactionNumber transactionType transactionBarcode" +
        " total subTotal taxes instantSavings totalItemCount" +
        " warehouseAddress1 warehouseCity warehouseState warehousePostalCode" +
        " itemArray { itemNumber itemDescription01 itemDescription02 itemIdentifier unit amount taxFlag }" +
        " tenderArray { tenderTypeCode tenderDescription amountTender }" +
        " couponArray { upcnumberCoupon }" +
        " } } }";

      const dayMs = 24 * 60 * 60 * 1000;
      const now = new Date();
      const maxYears = 10;
      let emptyStreak = 0;
      const seen = new Set<string>();
      const allReceipts: Array<Record<string, unknown>> = [];

      for (let y = 0; y < maxYears; y++) {
        const end = new Date(now.getTime() - y * 365 * dayMs);
        const start = new Date(now.getTime() - ((y + 1) * 365 - 1) * dayMs);
        showBox(
          "Costco Sync",
          "Fetching " +
            fmtDate(start) +
            " to " +
            fmtDate(end) +
            " (" +
            allReceipts.length +
            " receipts so far)..."
        );

        const res = await fetch(
          "https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "costco-x-authorization": "Bearer " + idToken,
              "costco-x-wcs-clientid": clientID,
              "client-identifier": "481b1aec-aa3b-454b-b81b-48187e28f205",
              "costco.env": "ecom",
              "costco.service": "restOrders",
            },
            body: JSON.stringify({
              query: query,
              variables: {
                startDate: fmtDate(start),
                endDate: fmtDate(end),
                documentType: "all",
                documentSubType: "all",
              },
            }),
          }
        );

        if (!res.ok) {
          throw new Error("HTTP " + res.status + " " + res.statusText);
        }

        const payload = await res.json();
        if (payload.errors && payload.errors.length) {
          throw new Error(
            "GraphQL error: " +
              payload.errors
                .map(function (e: { message?: string }) {
                  return e.message || JSON.stringify(e);
                })
                .join("; ")
          );
        }

        const chunkReceipts =
          payload &&
          payload.data &&
          payload.data.receiptsWithCounts &&
          Array.isArray(payload.data.receiptsWithCounts.receipts)
            ? payload.data.receiptsWithCounts.receipts
            : [];

        for (let i = 0; i < chunkReceipts.length; i++) {
          const rec = chunkReceipts[i];
          const key = rec && rec.transactionBarcode ? String(rec.transactionBarcode) : "";
          if (key && seen.has(key)) continue;
          if (key) seen.add(key);
          allReceipts.push(rec);
        }

        if (chunkReceipts.length === 0) {
          emptyStreak++;
        } else {
          emptyStreak = 0;
        }
        if (emptyStreak >= 2) {
          break;
        }
      }

      const rawJson = JSON.stringify(allReceipts);
      const fallbackActions = function (copyText: string) {
        return [
          {
            label: "Download costco-receipts.json",
            onClick: function () {
              downloadJson(rawJson);
            },
          },
          {
            label: "Copy payload",
            onClick: async function () {
              try {
                await navigator.clipboard.writeText(copyText);
                showBox("Costco Sync", "Payload copied to clipboard.", fallbackActions(copyText));
              } catch (e) {
                showBox(
                  "Costco Sync",
                  "Clipboard copy failed: " + (e instanceof Error ? e.message : String(e)),
                  fallbackActions(copyText)
                );
              }
            },
          },
        ];
      };

      if (typeof CompressionStream === "undefined") {
        showBox(
          "Costco Sync - Compression Unavailable",
          "Fetched " +
            allReceipts.length +
            " receipts. Use Download or Copy below.",
          fallbackActions(rawJson)
        );
        return;
      }

      const gzStream = new Blob([rawJson])
        .stream()
        .pipeThrough(new CompressionStream("gzip"));
      const gzBytes = new Uint8Array(await new Response(gzStream).arrayBuffer());
      const encoded = toB64Url(gzBytes);

      if (encoded.length <= MAX_LEN) {
        const fullUrl = DEST + "#import=" + encoded;
        const openActions = [
          {
            label: "Open Costco Explorer ->",
            href: fullUrl,
            primary: true,
          },
          ...fallbackActions(encoded),
        ];
        const opened = window.open(fullUrl, "_blank");
        if (opened) {
          try {
            opened.opener = null;
          } catch {
            // ignore cross-origin opener assignment restrictions
          }
          showBox(
            "Costco Sync",
            "Fetched " +
              allReceipts.length +
              " receipts (" +
              Math.round(encoded.length / 1024) +
              " KB). Opened in a new tab!",
            openActions
          );
        } else {
          showBox(
            "Costco Sync",
            "Fetched " +
              allReceipts.length +
              " receipts (" +
              Math.round(encoded.length / 1024) +
              " KB). Tap Open below (leaves costco.com open):",
            openActions
          );
        }
      } else {
        showBox(
          "Costco Sync - Too Large for URL",
          "Fetched " +
            allReceipts.length +
            " receipts (" +
            Math.round(encoded.length / 1024) +
            " KB compressed). Use Download or Copy below.",
          fallbackActions(encoded)
        );
      }
    } catch (err) {
      showBox("Costco Sync - Error", err instanceof Error ? err.message : String(err));
    }
  };

  return (
    "void((" +
    fn.toString() +
    ")(" +
    JSON.stringify(targetUrl) +
    "," +
    String(MAX_FRAGMENT_CHARS) +
    "))"
  );
}

export function buildBookmarkletUrl(targetUrl: string): string {
  return "javascript:" + encodeURIComponent(buildBookmarkletSource(targetUrl));
}
