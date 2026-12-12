// =============================================
// pageSizes.ts - Industry-standard paper sizes, margins, pagination, and print CSS
// =============================================
import type { PageSizePreset, WritingMode } from "@/types/lantern";

export const CSS_PX_PER_INCH = 96;

export interface PageMarginsIn {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ResolvedPageSpec {
  id: Exclude<PageSizePreset, "auto">;
  label: string;
  dimensionsLabel: string;
  pageless: boolean;
  widthIn: number;
  heightIn: number;
  widthPx: number;
  heightPx: number;
  marginsIn: PageMarginsIn;
  marginsPx: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  bodyHeightPx: number;
  pageNumberPlacement: "top-right-from-2" | "bottom-center" | "none";
}

export interface PageSizeOption {
  id: PageSizePreset;
  label: string;
  detail: string;
}

export const PAGE_SIZE_OPTIONS: readonly PageSizeOption[] = [
  { id: "auto", label: "Auto by template", detail: "Matches the active writing mode standard" },
  { id: "us-letter", label: "US Letter", detail: "8.5 x 11 in (Screenplay, Essay)" },
  { id: "a4", label: "A4", detail: "210 x 297 mm (International, Blog)" },
  { id: "trade-6x9", label: "Trade Book (6 x 9 in)", detail: "6.0 x 9.0 in (Fiction)" },
  { id: "digest-5.5x8.5", label: "Digest / Chapbook", detail: "5.5 x 8.5 in (Poem)" },
  { id: "a5", label: "A5 Notebook", detail: "148 x 210 mm (Journal)" },
  { id: "pageless", label: "Pageless (Fluid)", detail: "Continuous scroll without page breaks" },
] as const;

interface RawSizeSpec {
  id: Exclude<PageSizePreset, "auto">;
  label: string;
  dimensionsLabel: string;
  pageless: boolean;
  widthIn: number;
  heightIn: number;
  defaultMargins: PageMarginsIn;
}

const RAW_SIZES: Record<Exclude<PageSizePreset, "auto">, RawSizeSpec> = {
  "us-letter": {
    id: "us-letter",
    label: "US Letter",
    dimensionsLabel: "8.5 x 11 in",
    pageless: false,
    widthIn: 8.5,
    heightIn: 11,
    defaultMargins: { top: 1, right: 1, bottom: 1, left: 1 },
  },
  a4: {
    id: "a4",
    label: "A4",
    dimensionsLabel: "210 x 297 mm",
    pageless: false,
    widthIn: 8.27,
    heightIn: 11.69,
    defaultMargins: { top: 0.85, right: 0.85, bottom: 0.85, left: 0.85 },
  },
  "trade-6x9": {
    id: "trade-6x9",
    label: "Trade Book",
    dimensionsLabel: "6 x 9 in",
    pageless: false,
    widthIn: 6,
    heightIn: 9,
    defaultMargins: { top: 0.85, right: 0.75, bottom: 0.85, left: 0.85 },
  },
  "digest-5.5x8.5": {
    id: "digest-5.5x8.5",
    label: "Digest",
    dimensionsLabel: "5.5 x 8.5 in",
    pageless: false,
    widthIn: 5.5,
    heightIn: 8.5,
    defaultMargins: { top: 0.85, right: 0.9, bottom: 0.85, left: 0.9 },
  },
  a5: {
    id: "a5",
    label: "A5 Notebook",
    dimensionsLabel: "148 x 210 mm",
    pageless: false,
    widthIn: 5.83,
    heightIn: 8.27,
    defaultMargins: { top: 0.75, right: 0.75, bottom: 0.75, left: 0.75 },
  },
  pageless: {
    id: "pageless",
    label: "Pageless",
    dimensionsLabel: "Fluid",
    pageless: true,
    widthIn: 8,
    heightIn: 0,
    defaultMargins: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
  },
};

export const MODE_DEFAULT_PAGE_SIZE: Record<WritingMode, Exclude<PageSizePreset, "auto">> = {
  screenplay: "us-letter",
  fiction: "trade-6x9",
  essay: "us-letter",
  poem: "digest-5.5x8.5",
  journal: "a5",
  blog: "a4",
};

const SCREENPLAY_MARGINS: PageMarginsIn = {
  top: 1,
  right: 1,
  bottom: 1,
  left: 1.5,
};

export function resolvePageSpec(
  mode: WritingMode,
  preset: PageSizePreset = "auto",
): ResolvedPageSpec {
  const resolvedId = preset === "auto" ? MODE_DEFAULT_PAGE_SIZE[mode] : preset;
  const raw = RAW_SIZES[resolvedId];
  const marginsIn =
    mode === "screenplay" && !raw.pageless && resolvedId === "us-letter"
      ? SCREENPLAY_MARGINS
      : raw.defaultMargins;

  const widthPx = Math.round(raw.widthIn * CSS_PX_PER_INCH);
  const heightPx = Math.round(raw.heightIn * CSS_PX_PER_INCH);
  const marginsPx = {
    top: Math.round(marginsIn.top * CSS_PX_PER_INCH),
    right: Math.round(marginsIn.right * CSS_PX_PER_INCH),
    bottom: Math.round(marginsIn.bottom * CSS_PX_PER_INCH),
    left: Math.round(marginsIn.left * CSS_PX_PER_INCH),
  };
  const bodyHeightPx = raw.pageless
    ? 0
    : Math.max(120, heightPx - marginsPx.top - marginsPx.bottom);

  const pageNumberPlacement = raw.pageless
    ? "none"
    : mode === "screenplay"
      ? "top-right-from-2"
      : "bottom-center";

  return {
    id: raw.id,
    label: raw.label,
    dimensionsLabel: raw.dimensionsLabel,
    pageless: raw.pageless,
    widthIn: raw.widthIn,
    heightIn: raw.heightIn,
    widthPx,
    heightPx,
    marginsIn,
    marginsPx,
    bodyHeightPx,
    pageNumberPlacement,
  };
}

export function computePageCount(contentHeightPx: number, pageHeightPx: number): number {
  if (!Number.isFinite(pageHeightPx) || pageHeightPx <= 0) return 1;
  if (!Number.isFinite(contentHeightPx) || contentHeightPx <= 0) return 1;
  return Math.max(1, Math.ceil(contentHeightPx / pageHeightPx));
}

export function buildPrintPageCss(spec: ResolvedPageSpec): string {
  if (spec.pageless) {
    return "@page { size: auto; margin: 1in; }";
  }
  const { top, right, bottom, left } = spec.marginsIn;
  return `@page { size: ${spec.widthIn}in ${spec.heightIn}in; margin: ${top}in ${right}in ${bottom}in ${left}in; }`;
}
