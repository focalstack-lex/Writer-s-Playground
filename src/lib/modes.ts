// =============================================
// modes.ts - Canonical writing mode definitions and editor behavior metadata
// =============================================
import type { EditorFont, WritingMode } from "@/types/lantern";

export interface WritingModeConfig {
  id: WritingMode;
  label: string;
  description: string;
  recommendedFont: EditorFont;
  placeholder: string;
  smartQuotes: boolean;
  preserveWhitespace: boolean;
  autoLists: boolean;
}

const MODE_CONFIG_BY_ID: Record<WritingMode, WritingModeConfig> = {
  fiction: {
    id: "fiction",
    label: "Fiction",
    description: "Chapters, warm prose, smart quotes, and scene break ornaments.",
    recommendedFont: "literata",
    placeholder: "Begin your story...",
    smartQuotes: true,
    preserveWhitespace: false,
    autoLists: true,
  },
  essay: {
    id: "essay",
    label: "Essay",
    description: "Structured argument with title, subtitle, and thesis framing.",
    recommendedFont: "literata",
    placeholder: "Start with a clear thought...",
    smartQuotes: true,
    preserveWhitespace: false,
    autoLists: true,
  },
  poem: {
    id: "poem",
    label: "Poem",
    description: "Preserves leading spaces and stanza breaks without auto-lists.",
    recommendedFont: "literata",
    placeholder: "Write the first line...",
    smartQuotes: true,
    preserveWhitespace: true,
    autoLists: false,
  },
  journal: {
    id: "journal",
    label: "Journal",
    description: "Dated daily entries for quiet, freeform reflection.",
    recommendedFont: "literata",
    placeholder: "What is on your mind today...",
    smartQuotes: true,
    preserveWhitespace: false,
    autoLists: true,
  },
  blog: {
    id: "blog",
    label: "Blog",
    description: "Clear headings, short sections, and ready-to-edit links.",
    recommendedFont: "literata",
    placeholder: "Share an idea...",
    smartQuotes: true,
    preserveWhitespace: false,
    autoLists: true,
  },
  screenplay: {
    id: "screenplay",
    label: "Screenplay",
    description: "Courier layout with scene heading, character, and dialogue cues.",
    recommendedFont: "courier",
    placeholder: "FADE IN: begin your scene...",
    smartQuotes: false,
    preserveWhitespace: false,
    autoLists: true,
  },
};

export const WRITING_MODES: readonly WritingModeConfig[] = [
  MODE_CONFIG_BY_ID.fiction,
  MODE_CONFIG_BY_ID.essay,
  MODE_CONFIG_BY_ID.poem,
  MODE_CONFIG_BY_ID.journal,
  MODE_CONFIG_BY_ID.blog,
  MODE_CONFIG_BY_ID.screenplay,
] as const;

/**
 * Look up the canonical configuration for a writing mode.
 */
export function getModeConfig(mode: WritingMode): WritingModeConfig {
  return MODE_CONFIG_BY_ID[mode];
}
