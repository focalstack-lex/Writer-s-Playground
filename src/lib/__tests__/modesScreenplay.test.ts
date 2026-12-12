// =============================================
// modesScreenplay.test.ts - Unit tests for modes, templates, and screenplay rules
// =============================================
import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { WRITING_MODES, getModeConfig } from "@/lib/modes";
import {
  formatJournalDate,
  getBlankDocumentContent,
  getModeTemplate,
} from "@/lib/templates";
import { extractPlainText } from "@/lib/wordCount";
import {
  SCREENPLAY_ELEMENT_ORDER,
  ScreenplayExtension,
  cycleScreenplayElement,
  detectScreenplayElement,
  isScreenplayElementType,
  nextElementAfterEnter,
  type ScreenplayElementType,
} from "@/components/editor/extensions/screenplay";
import type { WritingMode } from "@/types/lantern";

const ALL_MODES: readonly WritingMode[] = [
  "fiction",
  "essay",
  "poem",
  "journal",
  "blog",
  "screenplay",
];

describe("modes metadata", () => {
  it("defines canonical metadata for all 6 writing modes", () => {
    expect(WRITING_MODES).toHaveLength(6);
    expect(WRITING_MODES.map((m) => m.id)).toEqual([...ALL_MODES]);

    for (const mode of ALL_MODES) {
      const cfg = getModeConfig(mode);
      expect(cfg.id).toBe(mode);
      expect(cfg.label.length).toBeGreaterThan(0);
      expect(cfg.description.length).toBeGreaterThan(0);
      expect(cfg.placeholder.length).toBeGreaterThan(0);
    }
  });

  it("assigns recommended fonts and editor behavior flags accurately", () => {
    for (const mode of ["fiction", "essay", "poem", "journal", "blog"] as const) {
      expect(getModeConfig(mode).recommendedFont).toBe("literata");
    }
    expect(getModeConfig("screenplay").recommendedFont).toBe("courier");

    expect(getModeConfig("poem").preserveWhitespace).toBe(true);
    expect(getModeConfig("poem").autoLists).toBe(false);

    for (const mode of ["fiction", "essay", "journal", "blog", "screenplay"] as const) {
      expect(getModeConfig(mode).preserveWhitespace).toBe(false);
      expect(getModeConfig(mode).autoLists).toBe(true);
    }

    expect(getModeConfig("fiction").smartQuotes).toBe(true);
    expect(getModeConfig("screenplay").smartQuotes).toBe(false);
  });
});

describe("mode templates", () => {
  it("returns fresh blank document content on every call", () => {
    const first = getBlankDocumentContent();
    const second = getBlankDocumentContent();

    expect(first).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(first).not.toBe(second);
    expect(first.content).not.toBe(second.content);
  });

  it("builds a fiction template with Chapter One heading and atmospheric prompt", () => {
    const tpl = getModeTemplate("fiction");
    expect(tpl.title).toBe("Chapter One");
    expect(tpl.contentJSON.type).toBe("doc");

    const blocks = tpl.contentJSON.content ?? [];
    expect(blocks[0]?.type).toBe("heading");
    expect(blocks[0]?.attrs?.level).toBe(1);
    expect(extractPlainText(blocks[0]!)).toBe("Chapter One");
    expect(blocks[1]?.type).toBe("paragraph");
    expect(extractPlainText(blocks[1]!).length).toBeGreaterThan(20);
  });

  it("builds an essay template with title, subtitle, and thesis placeholder", () => {
    const tpl = getModeTemplate("essay");
    expect(tpl.title).toBe("Untitled Essay");

    const blocks = tpl.contentJSON.content ?? [];
    expect(blocks[0]?.type).toBe("heading");
    expect(blocks[0]?.attrs?.level).toBe(1);
    expect(blocks[1]?.type).toBe("heading");
    expect(blocks[1]?.attrs?.level).toBe(2);
    expect(blocks[2]?.type).toBe("paragraph");
    expect(extractPlainText(blocks[2]!).toLowerCase()).toContain("thesis");
  });

  it("builds a poem template with title and two gentle stanza lines", () => {
    const tpl = getModeTemplate("poem");
    expect(tpl.title).toBe("Untitled Poem");

    const blocks = tpl.contentJSON.content ?? [];
    expect(blocks[0]?.type).toBe("heading");
    expect(blocks[1]?.type).toBe("paragraph");

    const stanzaText = extractPlainText(blocks[1]!);
    const lines = stanzaText.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.trim().length).toBeGreaterThan(0);
    expect(lines[1]?.trim().length).toBeGreaterThan(0);
  });

  it("builds a journal template with deterministic formatted date heading and prompt", () => {
    const sampleDate = new Date(2026, 11, 12);
    const expectedDate = formatJournalDate(sampleDate);
    const tpl = getModeTemplate("journal", sampleDate);

    expect(expectedDate).toContain("December");
    expect(expectedDate).toContain("12");
    expect(expectedDate).toContain("2026");
    expect(tpl.title).toBe(expectedDate);

    const blocks = tpl.contentJSON.content ?? [];
    expect(blocks[0]?.type).toBe("heading");
    expect(extractPlainText(blocks[0]!)).toBe(expectedDate);
    expect(blocks[1]?.type).toBe("paragraph");
    expect(extractPlainText(blocks[1]!).length).toBeGreaterThan(10);
  });

  it("builds a blog template with post title, H2 sections, and a link placeholder", () => {
    const tpl = getModeTemplate("blog");
    expect(tpl.title).toBe("Untitled Post");

    const blocks = tpl.contentJSON.content ?? [];
    const h2Blocks = blocks.filter(
      (block) => block.type === "heading" && block.attrs?.level === 2,
    );
    expect(h2Blocks.length).toBeGreaterThanOrEqual(2);

    const hasLinkMark = blocks.some((block) =>
      (block.content ?? []).some((inline) =>
        (inline.marks ?? []).some((mark) => mark.type === "link"),
      ),
    );
    expect(hasLinkMark).toBe(true);
  });

  it("builds a screenplay template with FADE IN, scene heading, action, character, and dialogue", () => {
    const tpl = getModeTemplate("screenplay");
    expect(tpl.title).toBe("Untitled Script");

    const blocks = tpl.contentJSON.content ?? [];
    expect(blocks).toHaveLength(5);

    expect(blocks[0]?.attrs?.screenplayType).toBe("transition");
    expect(extractPlainText(blocks[0]!)).toBe("FADE IN:");

    expect(blocks[1]?.attrs?.screenplayType).toBe("scene-heading");
    expect(extractPlainText(blocks[1]!)).toBe("INT. COFFEE SHOP - NIGHT");

    expect(blocks[2]?.attrs?.screenplayType).toBe("action");
    expect(blocks[3]?.attrs?.screenplayType).toBe("character");
    expect(blocks[4]?.attrs?.screenplayType).toBe("dialogue");
  });
});

describe("screenplay detection rules", () => {
  it("validates screenplay element type guards", () => {
    for (const elementType of SCREENPLAY_ELEMENT_ORDER) {
      expect(isScreenplayElementType(elementType)).toBe(true);
    }
    expect(isScreenplayElementType("heading")).toBe(false);
    expect(isScreenplayElementType(null)).toBe(false);
    expect(isScreenplayElementType(42)).toBe(false);
  });

  it("detects INT. and EXT. scene headings case-insensitively", () => {
    expect(detectScreenplayElement("INT. COFFEE SHOP - NIGHT", null)).toBe("scene-heading");
    expect(detectScreenplayElement("ext. rooftop garden - dawn", "action")).toBe("scene-heading");
    expect(detectScreenplayElement("  Int. Hallway - Continuous", "dialogue")).toBe("scene-heading");
    expect(detectScreenplayElement("INT./EXT. STATION PLATFORM - DUSK", null)).toBe("scene-heading");
  });

  it("detects TO: transitions as well as FADE IN: and FADE OUT:", () => {
    expect(detectScreenplayElement("CUT TO:", "dialogue")).toBe("transition");
    expect(detectScreenplayElement("DISSOLVE TO:", "action")).toBe("transition");
    expect(detectScreenplayElement("smash cut to:", "action")).toBe("transition");
    expect(detectScreenplayElement("FADE IN:", null)).toBe("transition");
    expect(detectScreenplayElement("FADE OUT:", "action")).toBe("transition");
    expect(detectScreenplayElement("fade out:", "dialogue")).toBe("transition");
  });

  it("detects parentheticals starting with ( after character or dialogue only", () => {
    expect(detectScreenplayElement("(quietly)", "character")).toBe("parenthetical");
    expect(detectScreenplayElement("(beat)", "dialogue")).toBe("parenthetical");
    expect(detectScreenplayElement("(still raining)", "action")).toBe("action");
    expect(detectScreenplayElement("(opening note)", null)).toBe("action");
  });

  it("detects short ALL-CAPS character cues and rejects invalid cues", () => {
    expect(detectScreenplayElement("MAYA", null)).toBe("character");
    expect(detectScreenplayElement("MAYA", "action")).toBe("character");
    expect(detectScreenplayElement("DR. CHEN (V.O.)", "scene-heading")).toBe("character");
    expect(detectScreenplayElement("A".repeat(36), "action")).toBe("character");

    // Too long (> 36 chars)
    expect(detectScreenplayElement("A".repeat(37), "action")).toBe("action");
    // Too few letters (< 2 letters)
    expect(detectScreenplayElement("A", "action")).toBe("action");
    expect(detectScreenplayElement("1984", "action")).toBe("action");
    // Contains lowercase
    expect(detectScreenplayElement("Maya", "action")).toBe("action");
    // Immediately following character or parenthetical becomes dialogue, not another character
    expect(detectScreenplayElement("WAIT", "character")).toBe("dialogue");
    expect(detectScreenplayElement("STOP", "parenthetical")).toBe("dialogue");
  });

  it("computes nextElementAfterEnter transitions accurately", () => {
    expect(nextElementAfterEnter("scene-heading")).toBe("action");
    expect(nextElementAfterEnter("character")).toBe("dialogue");
    expect(nextElementAfterEnter("parenthetical")).toBe("dialogue");
    expect(nextElementAfterEnter("dialogue", false)).toBe("dialogue");
    expect(nextElementAfterEnter("dialogue", true)).toBe("action");
    expect(nextElementAfterEnter("transition")).toBe("scene-heading");
    expect(nextElementAfterEnter("action")).toBe("action");
  });

  it("falls back to nextElementAfterEnter when no explicit syntax cue matches", () => {
    expect(detectScreenplayElement("A quiet gust shakes the awning.", "scene-heading")).toBe(
      "action",
    );
    expect(detectScreenplayElement("Did you hear that?", "character")).toBe("dialogue");
    expect(detectScreenplayElement("Only the wind.", "parenthetical")).toBe("dialogue");
    expect(detectScreenplayElement("Stay a little longer.", "dialogue")).toBe("dialogue");
    expect(detectScreenplayElement("", "dialogue")).toBe("action");
    expect(detectScreenplayElement("   ", "transition")).toBe("scene-heading");
    expect(detectScreenplayElement("Opening narration.", null)).toBe("action");
  });

  it("cycles forward (Tab) and backward (Shift+Tab) across all screenplay elements", () => {
    let current: ScreenplayElementType = SCREENPLAY_ELEMENT_ORDER[0]!;
    const forwardSequence: ScreenplayElementType[] = [current];

    for (let i = 0; i < SCREENPLAY_ELEMENT_ORDER.length; i += 1) {
      current = cycleScreenplayElement(current, false);
      forwardSequence.push(current);
    }

    expect(forwardSequence.slice(0, SCREENPLAY_ELEMENT_ORDER.length)).toEqual([
      ...SCREENPLAY_ELEMENT_ORDER,
    ]);
    expect(forwardSequence[SCREENPLAY_ELEMENT_ORDER.length]).toBe(
      SCREENPLAY_ELEMENT_ORDER[0],
    );

    // Reverse wrap from first element goes to last element
    expect(cycleScreenplayElement("scene-heading", true)).toBe("transition");
    expect(cycleScreenplayElement("transition", true)).toBe("dialogue");
    expect(cycleScreenplayElement("action", true)).toBe("scene-heading");
  });
});

describe("ScreenplayExtension TipTap integration", () => {
  it("renders data-screenplay-type attributes when enabled and supports element commands", () => {
    const template = getModeTemplate("screenplay");
    const editor = new Editor({
      extensions: [
        StarterKit,
        ScreenplayExtension.configure({ enabled: true }),
      ],
      content: template.contentJSON,
    });

    const html = editor.getHTML();
    expect(html).toContain('data-screenplay-type="transition"');
    expect(html).toContain('data-screenplay-type="scene-heading"');
    expect(html).toContain('data-screenplay-type="action"');
    expect(html).toContain('data-screenplay-type="character"');
    expect(html).toContain('data-screenplay-type="dialogue"');

    // Cycle the first paragraph from transition -> scene-heading
    editor.commands.setTextSelection(2);
    editor.commands.cycleScreenplayElement(false);
    expect(editor.getAttributes("paragraph").screenplayType).toBe("scene-heading");

    // Cycle backward from scene-heading -> transition
    editor.commands.cycleScreenplayElement(true);
    expect(editor.getAttributes("paragraph").screenplayType).toBe("transition");

    // Explicitly set element type
    editor.commands.setScreenplayElement("character");
    expect(editor.getAttributes("paragraph").screenplayType).toBe("character");

    editor.destroy();
  });

  it("omits data-screenplay-type attributes from HTML when disabled", () => {
    const template = getModeTemplate("screenplay");
    const editor = new Editor({
      extensions: [
        StarterKit,
        ScreenplayExtension.configure({ enabled: false }),
      ],
      content: template.contentJSON,
    });

    expect(editor.getHTML()).not.toContain("data-screenplay-type");
    editor.destroy();
  });
});
