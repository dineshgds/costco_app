import { Smartphone, Sparkles, Upload } from "lucide-react";

interface OnboardingViewProps {
  onGoToSync: () => void;
  onLoadSample: () => void;
}

export function OnboardingView({ onGoToSync, onLoadSample }: OnboardingViewProps) {
  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[#0060a9] text-white flex items-center justify-center text-2xl font-bold shadow-sm">
          C
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Costco Receipt Explorer
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          Search every Costco item you&apos;ve bought, inspect digital receipts,
          and track spending — 100% inside your browser. Your data never leaves
          your device.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={onGoToSync}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0060a9] dark:hover:border-sky-500 transition-colors shadow-sm"
        >
          <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0060a9] dark:text-sky-400 flex items-center justify-center mb-3">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="font-semibold text-sm mb-1">Sync from Chrome</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Use the one-tap bookmarklet on costco.com (Android Chrome or desktop)
            to pull your full available receipt history in a new tab.
          </p>
        </button>

        <button
          type="button"
          onClick={onGoToSync}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0060a9] dark:hover:border-sky-500 transition-colors shadow-sm"
        >
          <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-3">
            <Upload className="h-5 w-5" />
          </div>
          <div className="font-semibold text-sm mb-1">Upload or Paste JSON</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Import exports from <code>download_costco_receipts.js</code>,{" "}
            <code>receiptsWithCounts</code>, or an app backup.
          </p>
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0060a9] dark:hover:border-sky-500 transition-colors shadow-sm"
        >
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-3">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="font-semibold text-sm mb-1">Try Sample Data</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Explore the dashboard instantly with 24 synthetic multi-year Costco
            receipts (zero personal data).
          </p>
        </button>
      </div>
    </div>
  );
}
