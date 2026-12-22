import { useEffect, useState } from "react";
import {
  BarChart3,
  Database,
  Filter,
  Moon,
  ReceiptText,
  Search,
  Sun,
  X,
} from "lucide-react";
import type {
  DatePreset,
  FilterState,
  ReceiptTypeFilter,
} from "../types/receipt";
import type { ThemeMode } from "../hooks/useTheme";

export type AppView = "dashboard" | "search" | "receipts" | "sync";

interface LayoutProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasReceipts: boolean;
  isSampleData: boolean;
  onOpenSync: () => void;
  filter: FilterState;
  onFilterChange: (next: FilterState) => void;
  warehouses: Array<{ value: string; label: string; count: number }>;
  onShortcutSearch: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "search", label: "Search", icon: Search },
  { id: "receipts", label: "Receipts", icon: ReceiptText },
  { id: "sync", label: "Sync & Data", icon: Database },
];

const DATE_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: "ALL", label: "All Time" },
  { value: "YTD", label: "YTD" },
  { value: "LAST_12M", label: "Last 12M" },
  { value: "THIS_YEAR", label: "This Year" },
  { value: "LAST_YEAR", label: "Last Year" },
  { value: "CUSTOM", label: "Custom" },
];

export function Layout({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  hasReceipts,
  isSampleData,
  onOpenSync,
  filter,
  onFilterChange,
  warehouses,
  onShortcutSearch,
  children,
}: LayoutProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        onShortcutSearch();
      } else if (ev.key === "/" && !inInput && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault();
        onShortcutSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onShortcutSearch]);

  const showFilterBar =
    hasReceipts && (activeView === "dashboard" || activeView === "receipts");
  const hasActiveFilter =
    filter.datePreset !== "ALL" ||
    filter.warehouse !== "ALL" ||
    filter.typeFilter !== "ALL" ||
    Boolean(filter.monthFilter);

  const resetFilters = () =>
    onFilterChange({
      datePreset: "ALL",
      startDate: "",
      endDate: "",
      warehouse: "ALL",
      typeFilter: "ALL",
      monthFilter: null,
    });

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-56 lg:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-20">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#0060a9] text-white flex items-center justify-center font-bold text-lg shrink-0">
              C
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight truncate">
                Costco Explorer
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Local &amp; private
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#0060a9] text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={onShortcutSearch}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              Quick Search
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px]">
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-3.5 w-3.5" /> Light Mode
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" /> Dark Mode
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-56 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-[#0060a9] text-white flex items-center justify-center font-bold text-base">
              C
            </div>
            <span className="font-bold text-sm tracking-tight">Costco Explorer</span>
          </div>
          <div className="flex items-center gap-1">
            {showFilterBar && (
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-label="Toggle filters"
                className={`p-2 rounded-lg relative ${
                  hasActiveFilter
                    ? "text-[#0060a9] dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <Filter className="h-5 w-5" />
                {hasActiveFilter && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#0060a9]" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300"
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>

        {/* Sample Data Banner */}
        {isSampleData && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 px-4 py-2 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              Viewing <strong>sample demo data</strong> (24 synthetic receipts).
            </span>
            <button
              type="button"
              onClick={onOpenSync}
              className="font-semibold underline hover:no-underline"
            >
              Import your receipts
            </button>
          </div>
        )}

        {/* Global Filter Bar */}
        {showFilterBar && (
          <div
            className={`${
              filtersOpen ? "block" : "hidden"
            } md:block bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3`}
          >
            <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-2">
              <select
                aria-label="Date range"
                value={filter.datePreset}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    datePreset: e.target.value as DatePreset,
                    monthFilter: null,
                  })
                }
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {DATE_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>

              {filter.datePreset === "CUSTOM" && (
                <>
                  <input
                    type="date"
                    aria-label="Start date"
                    value={filter.startDate}
                    onChange={(e) =>
                      onFilterChange({
                        ...filter,
                        startDate: e.target.value,
                        monthFilter: null,
                      })
                    }
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    aria-label="End date"
                    value={filter.endDate}
                    onChange={(e) =>
                      onFilterChange({
                        ...filter,
                        endDate: e.target.value,
                        monthFilter: null,
                      })
                    }
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </>
              )}

              <select
                aria-label="Warehouse filter"
                value={filter.warehouse}
                onChange={(e) =>
                  onFilterChange({ ...filter, warehouse: e.target.value })
                }
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="ALL">All Warehouses</option>
                {warehouses.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label} ({w.count})
                  </option>
                ))}
              </select>

              <select
                aria-label="Transaction type filter"
                value={filter.typeFilter}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    typeFilter: e.target.value as ReceiptTypeFilter,
                  })
                }
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="ALL">All Types</option>
                <option value="PURCHASES">Purchases Only</option>
                <option value="REFUNDS">Refunds Only</option>
              </select>

              {filter.monthFilter && (
                <button
                  type="button"
                  onClick={() => onFilterChange({ ...filter, monthFilter: null })}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#0060a9]/10 text-[#0060a9] dark:bg-sky-900/40 dark:text-sky-300 text-xs font-semibold"
                >
                  Month: {filter.monthFilter}
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-9 px-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-4 md:px-6 md:py-6 pb-24 md:pb-10 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 safe-pb"
      >
        <div className="grid grid-cols-4 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[#0060a9] dark:text-sky-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
