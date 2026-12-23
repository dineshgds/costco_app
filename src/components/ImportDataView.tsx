import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { buildBookmarkletUrl } from "../lib/bookmarklet";
import type { ImportSummary } from "../types/receipt";

interface ImportDataViewProps {
  receiptCount: number;
  isSampleData: boolean;
  lastSummary: ImportSummary | null;
  onImportFiles: (files: FileList | File[]) => Promise<unknown>;
  onImportPaste: (text: string) => Promise<unknown>;
  onLoadSample: () => Promise<unknown>;
  onExportBackup: () => Promise<unknown>;
  onClearAll: () => Promise<unknown>;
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
  const [dragging, setDragging] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedBm, setCopiedBm] = useState(false);
  const [copiedTestBm, setCopiedTestBm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const testBookmarkletUrl = "javascript:alert('OK')";

  const targetUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://dineshgds.github.io/costco_app/";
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
    const ok = await copyText(testBookmarkletUrl);
    if (ok) {
      setCopiedTestBm(true);
      window.setTimeout(() => setCopiedTestBm(false), 2500);
    }
  };

  const bmCharCount = bookmarkletUrl.length.toLocaleString("en-US");

  return (
    <div className="space-y-4 sm:space-y-5 max-w-3xl">
      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {lastSummary && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200">
          <div className="font-semibold mb-1">
            Import complete{lastSummary.sourceLabel ? ` (${lastSummary.sourceLabel})` : ""}
          </div>
          <div className="text-xs sm:text-sm tabular-nums">
            Found: <strong>{lastSummary.totalFound}</strong> · Added:{" "}
            <strong>{lastSummary.added}</strong> · Duplicates skipped:{" "}
            <strong>{lastSummary.skippedDuplicates}</strong>
            {lastSummary.malformedCount > 0 && (
              <>
                {" "}
                · Malformed ignored: <strong>{lastSummary.malformedCount}</strong>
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

      {/* Bookmarklet Sync Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            1. One-Tap Sync Bookmarklet (Android Chrome &amp; Desktop)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Fetches all available receipt history (up to 10 years, stopping
            automatically once no older receipts remain) from your logged-in{" "}
            <code>costco.com</code> tab, strips membership/card numbers, compresses
            them, and opens Receipt Explorer in a new tab via <code>#import=</code>{" "}
            (leaving <code>costco.com</code> open).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyBookmarklet()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#0060a9] hover:bg-[#004e8a] text-white text-sm font-semibold transition-colors"
          >
            {copiedBm ? (
              <>
                <Check className="h-4 w-4" /> Copied! Paste into Bookmark URL
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copy Bookmarklet ({bmCharCount} chars)
              </>
            )}
          </button>

          <a
            href={bookmarkletUrl}
            onClick={(e) => e.preventDefault()}
            title="Drag this button onto your Chrome bookmarks bar"
            className="hidden sm:inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-dashed border-[#0060a9] text-[#0060a9] dark:text-sky-400 dark:border-sky-400 text-sm font-semibold hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-grab active:cursor-grabbing"
          >
            Costco Sync (Drag to Bar)
          </a>
        </div>

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
          <div>
            <strong>Best way for Android Chrome:</strong> Drag{" "}
            <strong>Costco Sync</strong> onto your <strong>Desktop Chrome</strong>{" "}
            bookmarks bar — Chrome Sync copies the full untruncated bookmark to
            your phone (pasting long URLs on Android can cut off the end).
          </div>
          <div>
            <strong>Running on Android:</strong> Stay on <code>costco.com</code>,
            tap the <strong>address bar</strong>, type <code>Costco Sync</code>,
            and tap the suggestion with the <strong>star icon</strong> (tapping
            it from the Bookmarks menu does nothing).
          </div>
        </div>

        <ol className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5 space-y-1">
          <li>
            On desktop, drag <strong>Costco Sync</strong> to your bookmarks bar;
            or tap <strong>Copy Bookmarklet</strong> and paste it into a bookmark
            URL named <code>Costco Sync</code>.
          </li>
          <li>
            Sign in on <strong>costco.com</strong> and run <code>Costco Sync</code>{" "}
            (on desktop it pre-opens a new tab right away, leaving{" "}
            <code>costco.com</code> untouched).
          </li>
        </ol>

        <details className="text-xs rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2">
          <summary className="cursor-pointer font-medium text-slate-600 dark:text-slate-300">
            Troubleshoot Android Chrome
          </summary>
          <div className="mt-2 space-y-2 text-slate-500 dark:text-slate-400">
            <p>
              To test in 5 seconds whether Android Chrome runs{" "}
              <code>javascript:</code> bookmarks on <code>costco.com</code> at
              all, save this tiny test bookmark and run it from the address bar:
            </p>
            <button
              type="button"
              onClick={() => void handleCopyTestBookmarklet()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copiedTestBm ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy 25-char Test Bookmarklet
                </>
              )}
            </button>
            <div className="font-mono text-[11px] break-all bg-slate-100 dark:bg-slate-800 rounded-md px-2 py-1.5">
              {testBookmarkletUrl}
            </div>
          </div>
        </details>

        <details className="text-xs">
          <summary className="cursor-pointer text-slate-500 dark:text-slate-400">
            Preview bookmarklet code
          </summary>
          <pre className="mt-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-auto max-h-40 whitespace-pre-wrap break-all font-mono text-[11px]">
            {bookmarkletUrl}
          </pre>
        </details>
      </section>

      {/* File Dropzone */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            2. Upload Receipt JSON Files
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Supports raw arrays (<code>download_costco_receipts.js</code>),{" "}
            <code>receiptsWithCounts</code> wrappers, and app backup files. Select
            multiple files at once to merge them.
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
            Drop JSON files here or tap to browse
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Duplicate receipts are skipped automatically by barcode.
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,application/json"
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

      {/* Paste Importer */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-semibold tracking-tight">
          3. Paste JSON or Sync Payload
        </h2>
        <textarea
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="Paste raw Costco receipt JSON or compressed bookmarklet payload..."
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
      </section>

      {/* Data Management */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Data Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Currently storing{" "}
              <strong className="tabular-nums">{receiptCount}</strong>{" "}
              {receiptCount === 1 ? "receipt" : "receipts"}
              {isSampleData ? " (sample data)" : ""} locally in IndexedDB.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={receiptCount === 0}
            onClick={() => void onExportBackup()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> Export Backup JSON
          </button>

          <button
            type="button"
            onClick={() => void onLoadSample()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-4 w-4" /> Load Sample Data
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
      </section>
    </div>
  );
}
