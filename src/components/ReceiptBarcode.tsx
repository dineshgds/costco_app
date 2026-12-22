import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { Maximize2, X } from "lucide-react";

interface ReceiptBarcodeProps {
  value: string;
  subtitle?: string;
}

function renderBarcodeSvg(
  el: SVGSVGElement | null,
  value: string,
  options: { width: number; height: number; fontSize: number; margin: number }
): boolean {
  if (!el || !value) return false;
  try {
    JsBarcode(el, value, {
      format: "CODE128",
      lineColor: "#000000",
      background: "#ffffff",
      width: options.width,
      height: options.height,
      margin: options.margin,
      displayValue: true,
      font: "ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: options.fontSize,
      textMargin: 6,
    });
    return true;
  } catch {
    return false;
  }
}

export function ReceiptBarcode({ value, subtitle }: ReceiptBarcodeProps) {
  const trimmed = value.trim();
  const inlineSvgRef = useRef<SVGSVGElement | null>(null);
  const modalSvgRef = useRef<SVGSVGElement | null>(null);
  const [inlineFailed, setInlineFailed] = useState(false);
  const [modalFailed, setModalFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!trimmed) {
      setInlineFailed(false);
      return;
    }
    const ok = renderBarcodeSvg(inlineSvgRef.current, trimmed, {
      width: 2,
      height: 64,
      fontSize: 13,
      margin: 12,
    });
    setInlineFailed(!ok);
  }, [trimmed]);

  useEffect(() => {
    if (!expanded || !trimmed) return;
    const ok = renderBarcodeSvg(modalSvgRef.current, trimmed, {
      width: 2.2,
      height: 96,
      fontSize: 15,
      margin: 16,
    });
    setModalFailed(!ok);
  }, [expanded, trimmed]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [expanded]);

  if (!trimmed) {
    return null;
  }

  return (
    <>
      <div className="pt-2">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Enlarge barcode for scanner"
          className="w-full rounded-xl bg-white text-black border border-slate-200 dark:border-slate-300 px-3 py-2.5 shadow-xs hover:shadow-sm transition-shadow cursor-pointer"
        >
          {inlineFailed ? (
            <div className="font-mono text-xs tracking-widest break-all py-2">
              {trimmed}
            </div>
          ) : (
            <svg
              ref={inlineSvgRef}
              role="img"
              aria-label={`Barcode ${trimmed}`}
              className="w-full max-w-[360px] h-auto mx-auto block"
            />
          )}
          <div className="mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-sans font-medium text-slate-600">
            <Maximize2 className="h-3 w-3" />
            Tap to enlarge for scanner
          </div>
        </button>
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged receipt barcode"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-black p-5 sm:p-6 shadow-2xl text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 text-left">
              <div className="min-w-0">
                <div className="text-sm font-sans font-bold tracking-tight">
                  Receipt Barcode
                </div>
                {subtitle && (
                  <div className="text-xs font-sans text-slate-600 truncate">
                    {subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close barcode"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 px-2 rounded-xl bg-white overflow-x-auto">
              {modalFailed ? (
                <div className="font-mono text-base tracking-widest break-all py-4">
                  {trimmed}
                </div>
              ) : (
                <svg
                  ref={modalSvgRef}
                  role="img"
                  aria-label={`Enlarged barcode ${trimmed}`}
                  className="w-full max-w-[420px] h-auto mx-auto block"
                />
              )}
            </div>

            <div className="text-[11px] font-sans text-slate-500">
              Tip: Turn up screen brightness if the scanner has trouble reading.
            </div>

            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="w-full h-11 rounded-xl bg-slate-900 text-white font-sans text-sm font-semibold hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
