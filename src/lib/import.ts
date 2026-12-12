// =============================================
// import.ts - Boundary-validated .md and .txt document importer
// =============================================
import type { JSONContent } from "@tiptap/react";
import { extractPlainText } from "@/lib/export";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export interface ParsedDocument {
  title: string | null;
  contentJSON: JSONContent;
  plainText: string;
  wordCount: number;
}

export type ImportFileResult =
  | { ok: true; title: string; contentJSON: JSONContent; plainText: string; wordCount: number }
  | { ok: false; error: string };

type MarkEntry = NonNullable<JSONContent["marks"]>[number];

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function stripRawHtml(input: string): string {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|svg|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*$/gi, "")
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*?)?\/?>/g, "");
}

function isSafeLinkHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    );
  } catch (error) {
    console.warn("Rejecting unsafe or malformed link during markdown import:", error);
    return false;
  }
}

function appendMark(nodes: JSONContent[], mark: MarkEntry): JSONContent[] {
  return nodes.map((node) =>
    node.type === "text" ? { ...node, marks: [...(node.marks ?? []), mark] } : node,
  );
}

function parseInlineMarkdown(input: string): JSONContent[] {
  const nodes: JSONContent[] = [];
  let cursor = 0;

  const pushPlainText = (value: string) => {
    if (!value) return;
    const last = nodes[nodes.length - 1];
    if (last && last.type === "text" && (!last.marks || last.marks.length === 0)) {
      last.text = (last.text ?? "") + value;
    } else {
      nodes.push({ type: "text", text: value });
    }
  };

  while (cursor < input.length) {
    const rest = input.slice(cursor);

    const doubleCode = /^``([\s\S]+?)``/.exec(rest);
    if (doubleCode?.[1] !== undefined) {
      nodes.push({ type: "text", text: doubleCode[1].trim(), marks: [{ type: "code" }] });
      cursor += doubleCode[0].length;
      continue;
    }
    const singleCode = /^`([^`\n]+)`/.exec(rest);
    if (singleCode?.[1] !== undefined) {
      nodes.push({ type: "text", text: singleCode[1], marks: [{ type: "code" }] });
      cursor += singleCode[0].length;
      continue;
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest);
    if (link?.[1] !== undefined && link[2] !== undefined) {
      const inner = parseInlineMarkdown(link[1]);
      nodes.push(
        ...(isSafeLinkHref(link[2]) ? appendMark(inner, { type: "link", attrs: { href: link[2] } }) : inner),
      );
      cursor += link[0].length;
      continue;
    }
    const boldItalic = /^\*\*\*([\s\S]+?)\*\*\*/.exec(rest);
    if (boldItalic?.[1] !== undefined) {
      const inner = parseInlineMarkdown(boldItalic[1]);
      nodes.push(...appendMark(appendMark(inner, { type: "italic" }), { type: "bold" }));
      cursor += boldItalic[0].length;
      continue;
    }
    const bold = /^(?:\*\*([\s\S]+?)\*\*|__([\s\S]+?)__)/.exec(rest);
    if (bold && (bold[1] ?? bold[2]) !== undefined) {
      nodes.push(...appendMark(parseInlineMarkdown((bold[1] ?? bold[2]) ?? ""), { type: "bold" }));
      cursor += bold[0].length;
      continue;
    }
    const strike = /^~~([\s\S]+?)~~/.exec(rest);
    if (strike?.[1] !== undefined) {
      nodes.push(...appendMark(parseInlineMarkdown(strike[1]), { type: "strike" }));
      cursor += strike[0].length;
      continue;
    }
    const highlight = /^==([\s\S]+?)==/.exec(rest);
    if (highlight?.[1] !== undefined) {
      nodes.push(...appendMark(parseInlineMarkdown(highlight[1]), { type: "highlight" }));
      cursor += highlight[0].length;
      continue;
    }
    const italic = /^(?:\*([^*\n]+)\*|_([^_\n]+)_)/.exec(rest);
    if (italic && (italic[1] ?? italic[2]) !== undefined) {
      nodes.push(...appendMark(parseInlineMarkdown((italic[1] ?? italic[2]) ?? ""), { type: "italic" }));
      cursor += italic[0].length;
      continue;
    }

    pushPlainText(input[cursor] ?? "");
    cursor += 1;
  }

  return nodes;
}

function isBlockStarter(line: string): boolean {
  const trimmed = line.trim();
  return (
    !trimmed ||
    /^```/.test(trimmed) ||
    /^#{1,6}\s+/.test(trimmed) ||
    /^(?:[-*_]\s*){3,}$/.test(trimmed) ||
    /^>\s?/.test(trimmed) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line)
  );
}

function parseMarkdownBlocks(lines: string[]): JSONContent[] {
  const blocks: JSONContent[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const fenceMatch = /^(`{3,})(.*)$/.exec(trimmed);
    if (fenceMatch?.[1]) {
      const fence = fenceMatch[1];
      const language = (fenceMatch[2] ?? "").trim() || null;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const candidate = lines[i] ?? "";
        if (candidate.trim().startsWith(fence)) {
          i += 1;
          break;
        }
        codeLines.push(candidate);
        i += 1;
      }
      const codeText = codeLines.join("\n");
      blocks.push({
        type: "codeBlock",
        attrs: { language },
        content: codeText ? [{ type: "text", text: codeText }] : [],
      });
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (headingMatch?.[1] && headingMatch[2] !== undefined) {
      blocks.push({
        type: "heading",
        attrs: { level: Math.min(3, headingMatch[1].length) },
        content: parseInlineMarkdown(stripRawHtml(headingMatch[2]).trim()),
      });
      i += 1;
      continue;
    }

    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) {
      blocks.push({ type: "horizontalRule" });
      i += 1;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test((lines[i] ?? "").trim())) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const inner = parseMarkdownBlocks(quoteLines);
      blocks.push({ type: "blockquote", content: inner.length > 0 ? inner : [{ type: "paragraph" }] });
      continue;
    }

    if (/^\s*[-*+]\s+/.test(rawLine)) {
      const items: JSONContent[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i] ?? "")) {
        const itemText = (lines[i] ?? "").replace(/^\s*[-*+]\s+/, "");
        items.push({
          type: "listItem",
          content: [{ type: "paragraph", content: parseInlineMarkdown(stripRawHtml(itemText)) }],
        });
        i += 1;
      }
      blocks.push({ type: "bulletList", content: items });
      continue;
    }

    const orderedFirst = /^\s*(\d+)\.\s+(.*)$/.exec(rawLine);
    if (orderedFirst?.[1]) {
      const start = Number.parseInt(orderedFirst[1], 10) || 1;
      const items: JSONContent[] = [];
      while (i < lines.length) {
        const match = /^\s*\d+\.\s+(.*)$/.exec(lines[i] ?? "");
        if (!match || match[1] === undefined) break;
        items.push({
          type: "listItem",
          content: [{ type: "paragraph", content: parseInlineMarkdown(stripRawHtml(match[1])) }],
        });
        i += 1;
      }
      blocks.push({ type: "orderedList", attrs: { start }, content: items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (i < lines.length && !isBlockStarter(lines[i] ?? "")) {
      paragraphLines.push(lines[i] ?? "");
      i += 1;
    }
    const contentNodes: JSONContent[] = [];
    paragraphLines.forEach((pLine, idx) => {
      const hasHardBreak = pLine.endsWith("  ");
      const cleaned = stripRawHtml(hasHardBreak ? pLine.slice(0, -2) : pLine);
      contentNodes.push(...parseInlineMarkdown(cleaned));
      if (idx < paragraphLines.length - 1) {
        contentNodes.push(hasHardBreak ? { type: "hardBreak" } : { type: "text", text: " " });
      }
    });
    const textCheck = extractPlainText({
      type: "doc",
      content: [{ type: "paragraph", content: contentNodes }],
    });
    if (textCheck.trim().length > 0) {
      blocks.push({ type: "paragraph", content: contentNodes });
    }
  }

  return blocks;
}

export function parseMarkdownToJSON(markdown: string): ParsedDocument {
  const normalized = markdown.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  const blocks = parseMarkdownBlocks(normalized.split("\n"));

  let title: string | null = null;
  for (const block of blocks) {
    if (block.type === "heading" && block.attrs?.level === 1) {
      const headingText = extractPlainText({ type: "doc", content: [block] }).trim();
      if (headingText) {
        title = headingText;
        break;
      }
    }
  }

  const contentJSON: JSONContent = {
    type: "doc",
    content: blocks.length > 0 ? blocks : [{ type: "paragraph" }],
  };
  const plainText = extractPlainText(contentJSON);
  return { title, contentJSON, plainText, wordCount: countWords(plainText) };
}

function parsePlainTextToJSON(rawText: string): ParsedDocument {
  const normalized = rawText.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);

  const blocks: JSONContent[] =
    paragraphs.length > 0
      ? paragraphs.map((chunk) => {
          const content: JSONContent[] = [];
          const lines = chunk.split("\n");
          lines.forEach((line, idx) => {
            if (line) content.push({ type: "text", text: line });
            if (idx < lines.length - 1) content.push({ type: "hardBreak" });
          });
          return { type: "paragraph", content };
        })
      : [{ type: "paragraph" }];

  const contentJSON: JSONContent = { type: "doc", content: blocks };
  const plainText = extractPlainText(contentJSON);
  return { title: null, contentJSON, plainText, wordCount: countWords(plainText) };
}

async function readFileBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === "function") {
    return new Uint8Array(await file.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("Expected ArrayBuffer from FileReader."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed."));
    reader.readAsArrayBuffer(file);
  });
}

export async function validateAndParseImportFile(file: File): Promise<ImportFileResult> {
  const dotIndex = file.name.lastIndexOf(".");
  const ext = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : "";
  if (ext !== ".md" && ext !== ".txt") {
    return {
      ok: false,
      error: `Could not import "${file.name}". Only .md and .txt files are supported.`,
    };
  }

  if (file.size > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: `Could not import "${file.name}". Files must be 5 MB or smaller.`,
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = await readFileBytes(file);
  } catch (error) {
    console.warn(`Failed reading file "${file.name}":`, error);
    return {
      ok: false,
      error: `Could not read "${file.name}". Please try selecting the file again.`,
    };
  }

  if (bytes.byteLength > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: `Could not import "${file.name}". Files must be 5 MB or smaller.`,
    };
  }

  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes));
  } catch (error) {
    console.warn(`UTF-8 decoding failed for "${file.name}":`, error);
    return {
      ok: false,
      error: `Could not import "${file.name}". The file must be valid UTF-8 text.`,
    };
  }

  const parsed = ext === ".md" ? parseMarkdownToJSON(decoded) : parsePlainTextToJSON(decoded);
  const baseName = dotIndex > 0 ? file.name.slice(0, dotIndex).trim() : file.name.trim();
  const title = parsed.title || baseName || "Untitled";

  return {
    ok: true,
    title,
    contentJSON: parsed.contentJSON,
    plainText: parsed.plainText,
    wordCount: parsed.wordCount,
  };
}
