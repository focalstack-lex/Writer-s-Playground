// =============================================
// pageSizes.test.ts - Unit tests for per-template paper sizes and pagination
// =============================================
import { describe, expect, it } from "vitest";
import {
  buildPrintPageCss,
  computePageCount,
  resolvePageSpec,
} from "@/lib/pageSizes";

describe("per-template standard paper sizes", () => {
  it("resolves Screenplay to US Letter with WGA 1.5in left margin and top-right numbering", () => {
    const spec = resolvePageSpec("screenplay", "auto");
    expect(spec.id).toBe("us-letter");
    expect(spec.widthIn).toBe(8.5);
    expect(spec.heightIn).toBe(11);
    expect(spec.widthPx).toBe(816);
    expect(spec.heightPx).toBe(1056);
    expect(spec.marginsIn.left).toBe(1.5);
    expect(spec.marginsIn.right).toBe(1);
    expect(spec.pageNumberPlacement).toBe("top-right-from-2");
  });

  it("maps each writing mode to its industry-standard trim size", () => {
    expect(resolvePageSpec("fiction", "auto").id).toBe("trade-6x9");
    expect(resolvePageSpec("essay", "auto").id).toBe("us-letter");
    expect(resolvePageSpec("essay", "auto").marginsIn.left).toBe(1);
    expect(resolvePageSpec("poem", "auto").id).toBe("digest-5.5x8.5");
    expect(resolvePageSpec("journal", "auto").id).toBe("a5");
    expect(resolvePageSpec("blog", "auto").id).toBe("a4");
  });

  it("respects explicit user overrides including pageless mode", () => {
    const a4Fiction = resolvePageSpec("fiction", "a4");
    expect(a4Fiction.id).toBe("a4");
    expect(a4Fiction.pageless).toBe(false);

    const fluid = resolvePageSpec("screenplay", "pageless");
    expect(fluid.pageless).toBe(true);
    expect(fluid.pageNumberPlacement).toBe("none");
  });

  it("computes page count accurately and generates exact @page print CSS", () => {
    expect(computePageCount(0, 1056)).toBe(1);
    expect(computePageCount(1056, 1056)).toBe(1);
    expect(computePageCount(1057, 1056)).toBe(2);
    expect(computePageCount(2200, 1056)).toBe(3);

    const scriptCss = buildPrintPageCss(resolvePageSpec("screenplay", "auto"));
    expect(scriptCss).toBe("@page { size: 8.5in 11in; margin: 1in 1in 1in 1.5in; }");

    const novelCss = buildPrintPageCss(resolvePageSpec("fiction", "auto"));
    expect(novelCss).toBe("@page { size: 6in 9in; margin: 0.85in 0.75in 0.85in 0.85in; }");
  });
});
