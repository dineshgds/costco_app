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
    const id = "__cs_ov__";
    function closeTab(t: Window | null) {
      if (t && !t.closed) {
        try {
          t.close();
        } catch {
          // ignore
        }
      }
    }
    function box(
      title: string,
      body: string | string[],
      acts?: Array<{ l: string; f?: () => void; h?: string; p?: boolean }>
    ) {
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement("div");
        el.id = id;
        el.style.cssText =
          "position:fixed;top:10px;left:10px;right:10px;z-index:2147483647;background:#0f172a;color:#f8fafc;padding:12px;border-radius:10px;font:14px/1.4 sans-serif;box-shadow:0 8px 24px #0008;max-height:70vh;overflow:auto";
        document.body.appendChild(el);
      }
      el.innerHTML = "";
      const h = document.createElement("div");
      h.style.cssText = "font-weight:700;margin-bottom:4px";
      h.textContent = title;
      el.appendChild(h);
      (Array.isArray(body) ? body : [body]).forEach(function (t) {
        const d = document.createElement("div");
        d.style.cssText = "word-break:break-word;margin-bottom:4px";
        d.textContent = t;
        el?.appendChild(d);
      });
      const r = document.createElement("div");
      r.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px";
      (acts || []).forEach(function (a) {
        const css =
          "padding:8px 12px;border-radius:8px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block;" +
          (a.p
            ? "background:#0060a9;color:#fff;border:0"
            : "background:#1e293b;color:#f8fafc;border:1px solid #334155");
        if (a.h) {
          const k = document.createElement("a");
          k.href = a.h;
          k.target = "_blank";
          k.rel = "noopener";
          k.textContent = a.l;
          k.style.cssText = css;
          r.appendChild(k);
        } else {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = a.l;
          b.style.cssText = css;
          if (a.f) b.onclick = a.f;
          r.appendChild(b);
        }
      });
      const c = document.createElement("button");
      c.type = "button";
      c.textContent = "Close";
      c.style.cssText =
        "padding:8px 10px;border-radius:8px;border:1px solid #334155;background:0;color:#cbd5e1;cursor:pointer;margin-left:auto";
      c.onclick = function () {
        el?.remove();
      };
      r.appendChild(c);
      el.appendChild(r);
    }
    function fmt(d: Date) {
      return (
        String(d.getMonth() + 1).padStart(2, "0") +
        "/" +
        String(d.getDate()).padStart(2, "0") +
        "/" +
        d.getFullYear()
      );
    }
    function b64u(u: Uint8Array) {
      let s = "";
      for (let i = 0; i < u.length; i += 0x8000) {
        s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)));
      }
      return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    function dl(txt: string) {
      const a = document.createElement("a");
      const u = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
      a.href = u;
      a.download = "costco-receipts.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(u);
      }, 1000);
    }

    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    let tab: Window | null = null;
    if (!isMobile) {
      try {
        tab = window.open("", "_blank");
        if (tab) {
          tab.document.title = "Syncing Costco Receipts...";
          tab.document.body.style.cssText =
            "font:16px sans-serif;padding:32px;background:#0f172a;color:#f8fafc";
          tab.document.body.textContent =
            "Fetching your Costco receipts... Please keep the Costco tab open.";
        }
      } catch {
        tab = null;
      }
    }

    try {
      box("Costco Sync", "Starting sync...");
      const tok = localStorage.getItem("idToken");
      const cid = localStorage.getItem("clientID");
      if (!tok || !cid) {
        closeTab(tab);
        const ks: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (/token|client/i.test(k)) ks.push(k);
        }
        box("Costco Sync - Not Signed In", [
          "Sign in on costco.com first.",
          "Found keys: " + (ks.length ? ks.join(", ") : "(none)"),
        ]);
        return;
      }

      const q =
        "query receiptsWithCounts($startDate:String!,$endDate:String!,$documentType:String!,$documentSubType:String!){receiptsWithCounts(startDate:$startDate,endDate:$endDate,documentType:$documentType,documentSubType:$documentSubType){receipts{warehouseName warehouseShortName documentType transactionDateTime transactionDate warehouseNumber registerNumber transactionNumber transactionType transactionBarcode total subTotal taxes instantSavings totalItemCount warehouseAddress1 warehouseCity warehouseState warehousePostalCode itemArray{itemNumber itemDescription01 itemDescription02 itemIdentifier unit amount taxFlag} tenderArray{tenderTypeCode tenderDescription amountTender} couponArray{upcnumberCoupon}}}}";

      const day = 864e5;
      const now = new Date();
      const maxYears = 10;
      let emptyStreak = 0;
      const seen = new Set<string>();
      const all: Array<Record<string, unknown>> = [];

      for (let y = 0; y < maxYears; y++) {
        const end = new Date(now.getTime() - y * 365 * day);
        const start = new Date(now.getTime() - ((y + 1) * 365 - 1) * day);
        box(
          "Costco Sync",
          "Fetching " + fmt(start) + " to " + fmt(end) + " (" + all.length + " so far)..."
        );
        const res = await fetch(
          "https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "costco-x-authorization": "Bearer " + tok,
              "costco-x-wcs-clientid": cid,
              "client-identifier": "481b1aec-aa3b-454b-b81b-48187e28f205",
              "costco.env": "ecom",
              "costco.service": "restOrders",
            },
            body: JSON.stringify({
              query: q,
              variables: {
                startDate: fmt(start),
                endDate: fmt(end),
                documentType: "all",
                documentSubType: "all",
              },
            }),
          }
        );
        if (!res.ok) throw new Error("HTTP " + res.status);
        const j = await res.json();
        if (j.errors && j.errors.length) {
          throw new Error(j.errors[0].message || "GraphQL error");
        }
        const list =
          j &&
          j.data &&
          j.data.receiptsWithCounts &&
          Array.isArray(j.data.receiptsWithCounts.receipts)
            ? j.data.receiptsWithCounts.receipts
            : [];
        for (let i = 0; i < list.length; i++) {
          const rec = list[i];
          const k = rec && rec.transactionBarcode ? String(rec.transactionBarcode) : "";
          if (k && seen.has(k)) continue;
          if (k) seen.add(k);
          all.push(rec);
        }
        emptyStreak = list.length ? 0 : emptyStreak + 1;
        if (emptyStreak >= 2) break;
      }

      const raw = JSON.stringify(all);
      const fb = function (cp: string) {
        return [
          {
            l: "Download JSON",
            f: function () {
              dl(raw);
            },
          },
          {
            l: "Copy payload",
            f: async function () {
              try {
                await navigator.clipboard.writeText(cp);
                box("Costco Sync", "Payload copied.", fb(cp));
              } catch (e) {
                box(
                  "Costco Sync",
                  "Copy failed: " + (e instanceof Error ? e.message : String(e)),
                  fb(cp)
                );
              }
            },
          },
        ];
      };

      if (typeof CompressionStream === "undefined") {
        closeTab(tab);
        box("Costco Sync", "Fetched " + all.length + " receipts. Download or Copy:", fb(raw));
        return;
      }

      const gz = await new Response(
        new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"))
      ).arrayBuffer();
      const enc = b64u(new Uint8Array(gz));

      if (enc.length > MAX_LEN) {
        closeTab(tab);
        box(
          "Costco Sync - Too Large",
          "Fetched " +
            all.length +
            " receipts (" +
            Math.round(enc.length / 1024) +
            " KB). Use Download or Copy:",
          fb(enc)
        );
        return;
      }

      const full = DEST + "#import=" + enc;
      const acts = [{ l: "Open Costco Explorer ->", h: full, p: true }, ...fb(enc)];
      const kb = Math.round(enc.length / 1024);

      if (tab && !tab.closed) {
        tab.location.href = full;
        try {
          tab.focus();
        } catch {
          // ignore
        }
        box(
          "Costco Sync",
          "Fetched " + all.length + " receipts (" + kb + " KB). Opened in new tab!",
          acts
        );
        return;
      }

      const w = window.open(full, "_blank");
      if (w) {
        try {
          w.opener = null;
        } catch {
          // ignore
        }
        box(
          "Costco Sync",
          "Fetched " + all.length + " receipts (" + kb + " KB). Opened in new tab!",
          acts
        );
      } else {
        box(
          "Costco Sync",
          "Fetched " +
            all.length +
            " receipts (" +
            kb +
            " KB). Tap Open below (leaves costco.com open):",
          acts
        );
      }
    } catch (err) {
      closeTab(tab);
      box("Costco Sync - Error", err instanceof Error ? err.message : String(err));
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
  return "javascript:" + encodeURI(buildBookmarkletSource(targetUrl)).replace(/#/g, "%23");
}
