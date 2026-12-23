import { useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Puzzle,
  Settings2,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { buildBookmarkletUrl } from "../lib/bookmarklet";
import type { ImportSummary } from "../types/receipt";

export interface ImportDataViewProps {
  receiptCount: number;
  isSampleData: boolean;
  lastSummary: ImportSummary | null;
  onImportFiles: (files: FileList | File[]) => Promise<unknown>;
  onImportPaste: (text: string) => Promise<unknown>;
  onLoadSample: () => Promise<unknown>;
  onExportBackup: () => Promise<unknown>;
  onClearAll: () => Promise<unknown>;
}

const EXTENSION_README_URL =
  "https://github.com/dineshgds/costco_app/tree/main/extension#readme";
const TEST_BOOKMARKLET_URL = "javascript:alert('OK')";

type DeviceTab = "computer" | "phone";

function detectInitialDeviceTab(): DeviceTab {
  if (typeof navigator === "undefined") return "computer";
  return /Android|iPhone|iPad/i.test(navigator.userAgent)
    ? "phone"
    : "computer";
}

export function ImportDataView({
  receiptCount,
  isSampleData,
  lastSummary,
  onImportFiles,
  onImportPaste,
  onLoadSample,
  onExportBackup,
  onClearAll,
}: ImportDataViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>(detectInitialDeviceTab);
  const [dragging, setDragging] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedBm, setCopiedBm] = useState(false);
  const [copiedTestBm, setCopiedTestBm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const targetUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return "https://dineshgds.github.io/costco_app/";
    }
    return `${window.location.origin}${window.location.pathname}`;
  }, []);

  const bookmarkletUrl = useMemo(
    () => buildBookmarkletUrl(targetUrl),
    [targetUrl]
  );

  const handleFiles = async (files: FileList | File[]) => {
    setError(null);
    setBusy(true);
    try {
      await onImportFiles(files);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = async () => {
    setError(null);
    setBusy(true);
    try {
      await onImportPaste(pasteText);
      setPasteText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string): Promise<boolean> => {
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    return ok;
  };

  const handleCopyBookmarklet = async () => {
    const ok = await copyText(bookmarkletUrl);
    if (ok) {
      setCopiedBm(true);
      window.setTimeout(() => setCopiedBm(false), 2500);
    }
  };

  const handleCopyTestBookmarklet = async () => {
    const ok = await copyText(TEST_BOOKMARKLET_URL);
    if (ok) {
      setCopiedTestBm(true);
      window.setTimeout(() => setCopiedTestBm(false), 2500);
    }
  };

  const receiptLabel = receiptCount === 1 ? "receipt" : "receipts";

  return (
    <div className="space-y-4 sm:space-y-5 max-w-3xl">
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {lastSummary && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200">
          <div className="font-semibold mb-1">
            Import complete
            {lastSummary.sourceLabel ? ` (${lastSummary.sourceLabel})` : ""}
          </div>
          <div className="text-xs sm:text-sm tabular-nums">
            Found: <strong>{lastSummary.totalFound}</strong> · Added:{" "}
            <strong>{lastSummary.added}</strong> · Duplicates skipped:{" "}
            <strong>{lastSummary.skippedDuplicates}</strong>
            {lastSummary.malformedCount > 0 && (
              <>
                {" "}
                · Skipped unrecognized:{" "}
                <strong>{lastSummary.malformedCount}</strong>
              </>
            )}
          </div>
          {lastSummary.errors.length > 0 && (
            <ul className="mt-1.5 text-xs list-disc pl-4 space-y-0.5">
              {lastSummary.errors.slice(0, 5).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Sync from Costco Section */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight">
              Sync from Costco
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Bring in your purchase history directly from your Costco account.
              Personal membership and card numbers are removed automatically.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Choose your device"
            className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 shrink-0 self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={deviceTab === "computer"}
              onClick={() => setDeviceTab("computer")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                deviceTab === "computer"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <Monitor className="h-4 w-4" />
              On a Computer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={deviceTab === "phone"}
              onClick={() => setDeviceTab("phone")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                deviceTab === "phone"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <Smartphone className="h-4 w-4" />
              On a Phone
            </button>
          </div>
        </div>

        {deviceTab === "computer" ? (
          <div className="space-y-3">
            {/* Option 1: Browser Extension */}
            <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/20 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-[#0060a9] text-white flex items-center justify-center shrink-0">
                    <Puzzle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">
                        Option 1: 1-Click Browser Extension
                      </h3>
                      <span className="inline-flex items-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                        Recommended
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      The quickest way to pull all your receipts anytime.
                    </p>
                  </div>
                </div>
              </div>

              <ol className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5 space-y-1">
                <li>Install the extension</li>
                <li>
                  Sign in on <strong>costco.com</strong>
                </li>
                <li>
                  Click <strong>Sync My Receipts</strong> — opens your dashboard
                  in a new tab
                </li>
              </ol>

              <div>
                <a
                  href={EXTENSION_README_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#0060a9] hover:bg-[#004e8a] text-white text-sm font-semibold transition-colors"
                >
                  Get the Extension
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Option 2: Quick Bookmark */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Bookmark className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">
                    Option 2: Quick Bookmark (No install)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Prefer not to install anything? Save this link to your
                    bookmarks bar.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={bookmarkletUrl}
                  onClick={(e) => e.preventDefault()}
                  title="Drag this button to your bookmarks bar"
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-dashed border-[#0060a9] text-[#0060a9] dark:text-sky-400 dark:border-sky-400 text-sm font-semibold hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-grab active:cursor-grabbing"
                >
                  Costco Sync
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyBookmarklet()}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
                >
                  {copiedBm ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" /> Copied Sync
                      Link!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" /> Copy Sync Link
                    </>
                  )}
                </button>
              </div>

              <ol className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5 space-y-1">
                <li>
                  Drag <strong>Costco Sync</strong> to your bookmarks bar (or
                  click <strong>Copy Sync Link</strong> and save it as a
                  bookmark).
                </li>
                <li>
                  Click it while signed into <strong>costco.com</strong>.
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Firefox on Android */}
            <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/20 p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-[#0060a9] text-white flex items-center justify-center shrink-0">
                  <Puzzle className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold">
                  Easiest on Android (Firefox)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                Install our free Firefox add-on → sign in on{" "}
                <strong>costco.com</strong> → tap{" "}
                <strong>Sync My Receipts</strong>.
              </p>
              <div>
                <a
                  href={EXTENSION_README_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#0060a9] hover:bg-[#004e8a] text-white text-sm font-semibold transition-colors"
                >
                  Get the Extension
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Chrome on Android */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Bookmark className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold">
                  Using Chrome on Android
                </h3>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyBookmarklet()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
              >
                {copiedBm ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" /> Copied Sync
                    Link!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" /> Copy Sync Link
                  </>
                )}
              </button>

              <ol className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1.5 list-none pl-0">
                <li>
                  <strong>Step 1:</strong> Tap <strong>Copy Sync Link</strong>{" "}
                  (or drag it to Desktop Chrome&apos;s bookmarks bar to sync
                  automatically).
                </li>
                <li>
                  <strong>Step 2:</strong> Save it as a bookmark named{" "}
                  <strong>Costco Sync</strong>.
                </li>
                <li>
                  <strong>Step 3:</strong> While signed in on{" "}
                  <strong>costco.com</strong>, tap the{" "}
                  <strong>address bar</strong>, type{" "}
                  <strong>Costco Sync</strong>, and tap the result with the{" "}
                  <strong>★ star icon</strong> (tapping from the Bookmarks
                  menu won&apos;t run it).
                </li>
              </ol>
            </div>
          </div>
        )}
      </section>

      {/* Upload a Receipt File Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Upload a Receipt File
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Already have a saved receipt file or backup? Add one or several
            files at once to merge them together.
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) {
              void handleFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-colors ${
            dragging
              ? "border-[#0060a9] bg-sky-50 dark:bg-sky-950/30"
              : "border-slate-300 dark:border-slate-700 hover:border-[#0060a9] dark:hover:border-sky-500"
          }`}
        >
          <Upload className="h-7 w-7 mx-auto text-slate-400 mb-2" />
          <div className="text-sm font-semibold">
            Drop receipt files here or tap to browse — duplicates are skipped
            automatically
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,application/json"
            aria-label="Upload receipt files"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>
      </section>

      {/* Advanced & Data Management (closed by default) */}
      <details className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white select-none">
          <span className="inline-flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-slate-400" />
            Advanced &amp; Data Management
          </span>
          <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>

        <div className="border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-6">
          {/* Receipt Storage & Controls */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Saved Data</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <strong className="tabular-nums">{receiptCount}</strong>{" "}
                {receiptLabel} saved on this device
                {isSampleData ? " (demo data)" : ""}.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={receiptCount === 0}
                onClick={() => void onExportBackup()}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <Download className="h-4 w-4" /> Save Backup File
              </button>

              <button
                type="button"
                onClick={() => void onLoadSample()}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-4 w-4" /> Load Demo Data
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  disabled={receiptCount === 0}
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" /> Clear All Data
                </button>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAll();
                      setConfirmClear(false);
                    }}
                    className="h-10 px-4 rounded-xl bg-rose-600 text-white text-sm font-semibold"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Paste Receipt Data */}
          <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Paste Receipt Data</h3>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste raw receipt JSON or sync payload..."
              className="w-full min-h-[110px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#0060a9]/40"
            />
            <button
              type="button"
              disabled={busy || !pasteText.trim()}
              onClick={() => void handlePaste()}
              className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold disabled:opacity-40"
            >
              Import Pasted Data
            </button>
          </div>

          {/* Bookmarklet Code & Android Test */}
          <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold">
              Bookmarklet Code &amp; Android Test
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              To quickly check whether Android Chrome runs{" "}
              <code>javascript:</code> bookmarks on <code>costco.com</code>,
              save this 25-character test bookmark and run it from the address
              bar:
            </p>
            <button
              type="button"
              onClick={() => void handleCopyTestBookmarklet()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copiedTestBm ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy 25-char Test
                  Bookmarklet
                </>
              )}
            </button>
            <div className="font-mono text-[11px] break-all bg-slate-100 dark:bg-slate-800 rounded-md px-2.5 py-1.5">
              {TEST_BOOKMARKLET_URL}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
              Full bookmarklet code (
              {bookmarkletUrl.length.toLocaleString("en-US")} chars):
            </div>
            <pre className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-auto max-h-40 whitespace-pre-wrap break-all font-mono text-[11px]">
              {bookmarkletUrl}
            </pre>
          </div>
        </div>
      </details>
    </div>
  );
}
