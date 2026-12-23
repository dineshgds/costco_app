// @ts-check
import {
  APP_URL,
  COSTCO_URL,
  MAX_FRAGMENT_CHARS,
  RECEIPTS_QUERY,
  buildImportUrl,
  encodeCompressedPayload,
  inPageFetchReceipts,
} from "./syncCore.js";

const api = /** @type {typeof chrome} */ (
  globalThis.browser ?? globalThis.chrome
);

const messageEl = /** @type {HTMLParagraphElement} */ (
  document.getElementById("message")
);
const statusEl = /** @type {HTMLDivElement} */ (
  document.getElementById("status")
);
const spinnerEl = /** @type {HTMLSpanElement} */ (
  document.getElementById("spinner")
);
const statusTextEl = /** @type {HTMLSpanElement} */ (
  document.getElementById("status-text")
);
const primaryBtn = /** @type {HTMLButtonElement} */ (
  document.getElementById("primary-btn")
);
const backupBtn = /** @type {HTMLButtonElement} */ (
  document.getElementById("backup-btn")
);
const privacyNoteEl = /** @type {HTMLElement} */ (
  document.getElementById("privacy-note")
);

/** @type {string | null} */
let lastJsonText = null;

/** @type {number | null} */
let activeTabId = null;

/**
 * Determine if a URL belongs to costco.com.
 * @param {string | undefined} rawUrl
 * @returns {boolean}
 */
function isCostcoUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return host === "costco.com" || host.endsWith(".costco.com");
  } catch {
    return false;
  }
}

/**
 * Display a status banner.
 * @param {'info' | 'success' | 'warn' | 'error'} kind
 * @param {string} text
 * @param {boolean} [showSpinner=false]
 */
function setStatus(kind, text, showSpinner = false) {
  statusEl.hidden = false;
  statusEl.className = `status is-${kind}`;
  spinnerEl.hidden = !showSpinner;
  statusTextEl.textContent = text;
}

function clearStatus() {
  statusEl.hidden = true;
  statusEl.className = "status";
  spinnerEl.hidden = true;
  statusTextEl.textContent = "";
}

/**
 * Trigger a local browser download of the fetched receipts JSON.
 * @param {string} jsonText
 */
function downloadBackup(jsonText) {
  const blob = new Blob([jsonText], { type: "application/json" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = "costco-receipts.json";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/**
 * Handle backup button click.
 */
function handleBackupClick() {
  if (!lastJsonText) return;
  downloadBackup(lastJsonText);
  setStatus("success", "Saved costco-receipts.json to your downloads.");
}

/**
 * Open costco.com in a new tab so the user can sign in.
 */
async function handleOpenCostcoClick() {
  try {
    await api.tabs.create({ url: COSTCO_URL });
    window.close();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    setStatus("error", `Could not open costco.com: ${detail}`);
  }
}

/**
 * Execute the in-page receipt sync script on the active Costco tab.
 */
async function handleSyncClick() {
  if (activeTabId === null) {
    setStatus("error", "No active Costco tab found. Refresh costco.com and try again.");
    return;
  }

  primaryBtn.disabled = true;
  backupBtn.hidden = true;
  backupBtn.className = "btn btn-secondary";
  lastJsonText = null;
  setStatus("info", "Fetching your Costco receipts…", true);

  try {
    const injections = await api.scripting.executeScript({
      target: { tabId: activeTabId },
      func: inPageFetchReceipts,
      args: [RECEIPTS_QUERY, 10],
    });

    const result = injections?.[0]?.result;
    if (!result) {
      setStatus(
        "error",
        "Could not run on this page. Make sure you are on www.costco.com and try again."
      );
      return;
    }

    if (!result.ok) {
      if (result.reason === "NOT_SIGNED_IN") {
        setStatus("warn", "Please sign in to costco.com first, then try again.");
      } else {
        setStatus(
          "error",
          result.message || "Could not fetch your receipts from Costco."
        );
      }
      return;
    }

    const receipts = Array.isArray(result.receipts) ? result.receipts : [];
    if (receipts.length === 0) {
      setStatus("info", "No in-warehouse receipts were found for this account.");
      return;
    }

    const jsonText = JSON.stringify(receipts);
    lastJsonText = jsonText;

    setStatus(
      "info",
      `Compressing ${receipts.length} receipt${receipts.length === 1 ? "" : "s"}…`,
      true
    );

    const encoded = await encodeCompressedPayload(jsonText);
    const label = `${receipts.length} receipt${receipts.length === 1 ? "" : "s"}`;

    if (encoded.length <= MAX_FRAGMENT_CHARS) {
      const importUrl = buildImportUrl(APP_URL, encoded);
      await api.tabs.create({ url: importUrl });
      setStatus(
        "success",
        `Synced ${label} to Costco Receipt Explorer in a new tab.`
      );
      backupBtn.className = "btn btn-secondary";
      backupBtn.hidden = false;
    } else {
      setStatus(
        "warn",
        `Found ${label}, which is too large for a one-click URL import. Save the backup file and import it manually in Costco Receipt Explorer.`
      );
      backupBtn.className = "btn btn-primary";
      backupBtn.hidden = false;
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    setStatus("error", `Sync failed: ${detail}`);
  } finally {
    primaryBtn.disabled = false;
  }
}

/**
 * Initialize popup state based on the active browser tab.
 */
async function init() {
  backupBtn.addEventListener("click", handleBackupClick);

  try {
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const activeTab = tabs?.[0];

    if (activeTab && typeof activeTab.id === "number" && isCostcoUrl(activeTab.url)) {
      activeTabId = activeTab.id;
      messageEl.textContent =
        "Ready to sync your in-warehouse receipts into Costco Receipt Explorer.";
      primaryBtn.textContent = "Sync My Receipts";
      primaryBtn.hidden = false;
      primaryBtn.addEventListener("click", handleSyncClick);
      privacyNoteEl.hidden = false;
      clearStatus();
    } else {
      activeTabId = null;
      messageEl.textContent =
        "Open costco.com and sign in to your account to sync your receipts locally.";
      primaryBtn.textContent = "Open costco.com & Sign In";
      primaryBtn.hidden = false;
      primaryBtn.addEventListener("click", handleOpenCostcoClick);
      privacyNoteEl.hidden = false;
      clearStatus();
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    messageEl.textContent = "Could not inspect the current browser tab.";
    setStatus("error", detail);
  }
}

void init();
