// =============================================
// PageSheetFrame.tsx - Physical page dimensions, page breaks, and @page print CSS
// =============================================
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  buildPrintPageCss,
  computePageCount,
  type ResolvedPageSpec,
} from "@/lib/pageSizes";
import type { WritingMode } from "@/types/lantern";

export interface PageSheetFrameProps {
  spec: ResolvedPageSpec;
  mode: WritingMode;
  children: ReactNode;
  onPageCountChange?: (pageCount: number) => void;
}

export function PageSheetFrame({
  spec,
  mode,
  children,
  onPageCountChange,
}: PageSheetFrameProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [pageCount, setPageCount] = useState(1);

  // Keep dynamic @page print rule synchronized with the active template paper size.
  useEffect(() => {
    const styleId = "lantern-dynamic-print-page";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildPrintPageCss(spec);
  }, [spec]);

  // Measure live content height to update visual page breaks and Page 1 of N readout.
  useEffect(() => {
    if (spec.pageless) {
      setPageCount(1);
      onPageCountChange?.(1);
      return;
    }

    const node = contentRef.current;
    if (!node) return;

    const measure = () => {
      const nextCount = computePageCount(node.scrollHeight, spec.heightPx);
      setPageCount(nextCount);
      onPageCountChange?.(nextCount);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [spec.pageless, spec.heightPx, onPageCountChange]);

  const sheetStyle = {
    "--page-width": `${spec.widthPx}px`,
    "--page-height": `${spec.heightPx}px`,
    "--page-pad-top": `${spec.marginsPx.top}px`,
    "--page-pad-right": `${spec.marginsPx.right}px`,
    "--page-pad-bottom": `${spec.marginsPx.bottom}px`,
    "--page-pad-left": `${spec.marginsPx.left}px`,
    minHeight: spec.pageless ? undefined : `${spec.heightPx * pageCount}px`,
  } as CSSProperties;

  const pageIndices = Array.from({ length: pageCount }, (_, idx) => idx + 1);

  return (
    <section
      aria-label="Writing page"
      className={
        spec.pageless
          ? "lantern-panel lantern-page-sheet lantern-page-pageless"
          : "lantern-panel lantern-page-sheet"
      }
      style={sheetStyle}
      data-testid="writing-panel"
      data-page-size={spec.id}
      data-page-count={pageCount}
      data-writing-mode={mode}
    >
      {/* Subtle page-size header tag in top-right on desktop */}
      {!spec.pageless && (
        <div className="lantern-page-size-tag lantern-no-print" aria-hidden="true">
          {spec.label} · {spec.dimensionsLabel}
        </div>
      )}

      {/* Visual page numbers and page-break bands when paginated */}
      {!spec.pageless &&
        pageIndices.map((pageNum) => {
          const topOffset = (pageNum - 1) * spec.heightPx;
          const showTopRightScriptNum =
            spec.pageNumberPlacement === "top-right-from-2" && pageNum >= 2;
          const showBottomCenterNum = spec.pageNumberPlacement === "bottom-center";

          return (
            <div key={pageNum} className="lantern-page-overlay-layer lantern-no-print" aria-hidden="true">
              {pageNum > 1 && (
                <div
                  className="lantern-page-break-band"
                  style={{ top: `${topOffset - 12}px` }}
                  data-testid="page-break-band"
                >
                  <span className="lantern-page-break-label">Page {pageNum}</span>
                </div>
              )}

              {showTopRightScriptNum && (
                <span
                  className="lantern-page-num-script"
                  style={{ top: `${topOffset + 28}px` }}
                >
                  {pageNum}.
                </span>
              )}

              {showBottomCenterNum && (
                <span
                  className="lantern-page-num-book"
                  style={{ top: `${topOffset + spec.heightPx - 36}px` }}
                >
                  {pageNum}
                </span>
              )}
            </div>
          );
        })}

      <div ref={contentRef} className="lantern-page-sheet-body">
        {children}
      </div>
    </section>
  );
}
