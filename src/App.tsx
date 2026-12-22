import { useCallback, useEffect, useMemo, useState } from "react";
import { Layout, type AppView } from "./components/Layout";
import { OnboardingView } from "./components/OnboardingView";
import { DashboardView } from "./components/DashboardView";
import { ItemSearchView } from "./components/ItemSearchView";
import { ReceiptListView } from "./components/ReceiptListView";
import { ReceiptDetailModal } from "./components/ReceiptDetailModal";
import { ImportDataView } from "./components/ImportDataView";
import { useTheme } from "./hooks/useTheme";
import { useReceipts } from "./hooks/useReceipts";
import { filterReceipts, getUniqueWarehouses } from "./lib/analytics";
import { DEFAULT_FILTER, type FilterState, type Receipt } from "./types/receipt";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    receipts,
    isSampleData,
    loading,
    lastSummary,
    pendingReplace,
    importRawJsonFiles,
    importPastedText,
    importCompressedFragment,
    confirmReplaceSampleWithReal,
    cancelReplaceSample,
    loadSampleData,
    clearAll,
    exportBackup,
  } = useReceipts();

  const [activeView, setActiveView] = useState<AppView>("dashboard");
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);
  const [selectedReceipt, setSelectedReceipt] = useState<{
    receipt: Receipt;
    highlightLineIds: string[];
  } | null>(null);
  const [hashError, setHashError] = useState<string | null>(null);

  const warehouses = useMemo(() => getUniqueWarehouses(receipts), [receipts]);
  const filteredReceipts = useMemo(
    () => filterReceipts(receipts, filter),
    [receipts, filter]
  );

  // Listen for bookmarklet #import=<compressed> handoff.
  const processHash = useCallback(async () => {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#import=")) return;
    const encoded = hash.slice("#import=".length);
    // Clear URL fragment immediately so receipt data never remains in browser history.
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search
    );
    if (!encoded) {
      setHashError("Bookmarklet handoff was empty.");
      return;
    }
    setHashError(null);
    try {
      const outcome = await importCompressedFragment(encoded);
      if (outcome !== "NEEDS_REPLACE_CONFIRM") {
        setActiveView("dashboard");
      }
    } catch (e) {
      setHashError(
        `Bookmarklet import failed: ${e instanceof Error ? e.message : String(e)}`
      );
      setActiveView("sync");
    }
  }, [importCompressedFragment]);

  useEffect(() => {
    if (!loading) {
      void processHash();
    }
  }, [loading, processHash]);

  useEffect(() => {
    const onHashChange = () => {
      void processHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [processHash]);

  const handleShortcutSearch = useCallback(() => {
    setActiveView("search");
    setSearchFocusSignal((n) => n + 1);
  }, []);

  const handleSelectMonth = useCallback((month: string) => {
    setFilter((prev) => ({ ...prev, monthFilter: month }));
    setActiveView("receipts");
  }, []);

  const handleInspectItem = useCallback((query: string) => {
    setSearchQuery(query);
    setActiveView("search");
  }, []);

  const handleOpenReceipt = useCallback(
    (receipt: Receipt, highlightLineIds: string[] = []) => {
      setSelectedReceipt({ receipt, highlightLineIds });
    },
    []
  );

  const showOnboarding = !loading && receipts.length === 0 && activeView !== "sync";

  return (
    <Layout
      activeView={activeView}
      onNavigate={setActiveView}
      theme={theme}
      onToggleTheme={toggleTheme}
      hasReceipts={receipts.length > 0}
      isSampleData={isSampleData}
      onOpenSync={() => setActiveView("sync")}
      filter={filter}
      onFilterChange={setFilter}
      warehouses={warehouses}
      onShortcutSearch={handleShortcutSearch}
    >
      {hashError && (
        <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
          <span>{hashError}</span>
          <button
            type="button"
            onClick={() => setHashError(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">
          Loading receipts...
        </div>
      ) : showOnboarding ? (
        <OnboardingView
          onGoToSync={() => setActiveView("sync")}
          onLoadSample={() => {
            void loadSampleData().then(() => setActiveView("dashboard"));
          }}
        />
      ) : (
        <>
          {activeView === "dashboard" && (
            <DashboardView
              receipts={filteredReceipts}
              onSelectMonth={handleSelectMonth}
              onInspectItem={handleInspectItem}
            />
          )}

          {activeView === "search" && (
            <ItemSearchView
              receipts={receipts}
              query={searchQuery}
              onQueryChange={setSearchQuery}
              focusSignal={searchFocusSignal}
              onOpenReceipt={handleOpenReceipt}
            />
          )}

          {activeView === "receipts" && (
            <ReceiptListView
              receipts={filteredReceipts}
              monthFilter={filter.monthFilter}
              onClearMonthFilter={() =>
                setFilter((prev) => ({ ...prev, monthFilter: null }))
              }
              onOpenReceipt={handleOpenReceipt}
            />
          )}

          {activeView === "sync" && (
            <ImportDataView
              receiptCount={receipts.length}
              isSampleData={isSampleData}
              lastSummary={lastSummary}
              onImportFiles={importRawJsonFiles}
              onImportPaste={importPastedText}
              onLoadSample={async () => {
                await loadSampleData();
                setActiveView("dashboard");
              }}
              onExportBackup={exportBackup}
              onClearAll={async () => {
                await clearAll();
                setFilter(DEFAULT_FILTER);
              }}
            />
          )}
        </>
      )}

      {selectedReceipt && (
        <ReceiptDetailModal
          receipt={selectedReceipt.receipt}
          highlightLineIds={selectedReceipt.highlightLineIds}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* Sample data replacement prompt */}
      {pendingReplace && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h2 className="text-base font-bold">Replace sample data?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              You are currently viewing synthetic sample data. Replace it with
              your{" "}
              <strong>{pendingReplace.receipts.length} imported receipts</strong>{" "}
              so demo and real records never mix?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cancelReplaceSample}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void confirmReplaceSampleWithReal().then(() =>
                    setActiveView("dashboard")
                  );
                }}
                className="h-10 px-4 rounded-xl bg-[#0060a9] text-white text-sm font-semibold"
              >
                Replace &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
