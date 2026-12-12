// =============================================
// wordCount.ts - Pure word count and TipTap plain text extraction helpers
// =============================================
import type { JSONContent } from "@tiptap/react";

const WORD_CHAR_PATTERN = /[\p{L}\p{N}]/u;

const INLINE_NODE_TYPES = new Set<string>([
  "text",
  "hardBreak",
  "image",
]);

/**
 * Count words in plain text.
 * Splits on whitespace and counts tokens containing at least one letter or digit,
 * so punctuation-only dividers (such as "***" or "---") do not inflate word counts.
 */
export function countWords(text: string): number {
  if (typeof text !== "string") {
    return 0;
  }

  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  const tokens = trimmed.split(/\s+/);
  let count = 0;

  for (const token of tokens) {
    if (WORD_CHAR_PATTERN.test(token)) {
      count += 1;
    }
  }

  return count;
}

function isInlineNode(node: JSONContent): boolean {
  return typeof node.type === "string" && INLINE_NODE_TYPES.has(node.type);
}

function extractNodeText(node: JSONContent | null | undefined): string {
  if (!node || typeof node !== "object") {
    return "";
  }

  if (node.type === "text") {
    return typeof node.text === "string" ? node.text : "";
  }

  if (node.type === "hardBreak") {
    return "\n";
  }

  if (node.type === "horizontalRule") {
    return "";
  }

  const children = node.content;
  if (!Array.isArray(children) || children.length === 0) {
    return "";
  }

  const allChildrenInline = children.every((child) => isInlineNode(child));
  if (allChildrenInline) {
    return children.map((child) => extractNodeText(child)).join("");
  }

  return children.map((child) => extractNodeText(child)).join("\n");
}

/**
 * Extract plain text from a TipTap JSONContent tree.
 * Preserves line breaks between block elements and hard breaks within blocks.
 */
export function extractPlainText(contentJSON: JSONContent): string {
  if (!contentJSON || typeof contentJSON !== "object") {
    return "";
  }

  return extractNodeText(contentJSON);
}
