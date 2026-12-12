// =============================================
// export.ts - Markdown, plain text, HTML, and PDF export serializers
// =============================================
import type { JSONContent } from "@tiptap/react";
import { getStorageAdapter } from "@/lib/storage";
import type { Doc, ThemeMode } from "@/types/lantern";

export type ExportFormat = "md" | "txt" | "html" | "pdf";

const MAX_SLUG_LENGTH = 80;

export function slugifyTitle(title: string): string {
  const normalized = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
  return normalized || "untitled";
}

export function formatLocalDateStamp(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildExportFilename(
  title: string,
  ext: string,
  date: Date = new Date(),
): string {
  const slug = slugifyTitle(title);
  const cleanExt = ext.replace(/^\.+/, "").toLowerCase() || "txt";
  return `${slug}-${formatLocalDateStamp(date)}.${cleanExt}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(rawHref: unknown): string | null {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const allowed =
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:";
    return allowed ? trimmed : null;
  } catch (error) {
    console.warn("Ignoring malformed export link href:", error);
    return null;
  }
}

function clampHeadingLevel(rawLevel: unknown): number {
  return typeof rawLevel === "number" ? Math.min(3, Math.max(1, Math.round(rawLevel))) : 1;
}

function wrapInlineCode(text: string): string {
  if (!text.includes("`")) return `\`${text}\``;
  const padded = text.startsWith("`") || text.endsWith("`") ? ` ${text} ` : text;
  return `\`\`${padded}\`\``;
}

function serializeMarksToMarkdown(text: string, marks?: JSONContent["marks"]): string {
  if (!marks || marks.length === 0) return text;
  let result = marks.some((mark) => mark.type === "code") ? wrapInlineCode(text) : text;

  for (const mark of marks) {
    if (mark.type === "bold") result = `**${result}**`;
    else if (mark.type === "italic") result = `*${result}*`;
    else if (mark.type === "underline") result = `<u>${result}</u>`;
    else if (mark.type === "strike") result = `~~${result}~~`;
    else if (mark.type === "highlight") result = `==${result}==`;
    else if (mark.type === "link") {
      const href = sanitizeHref(mark.attrs?.href);
      if (href) result = `[${result}](${href})`;
    }
  }
  return result;
}

function serializeInlineToMarkdown(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((node) => {
      if (node.type === "text") return serializeMarksToMarkdown(node.text ?? "", node.marks);
      if (node.type === "hardBreak") return "  \n";
      return serializeInlineToMarkdown(node.content);
    })
    .join("");
}

function serializeListToMarkdown(node: JSONContent, depth: number): string {
  const items = node.content ?? [];
  const isOrdered = node.type === "orderedList";
  const startRaw = node.attrs?.start;
  const start = typeof startRaw === "number" && Number.isFinite(startRaw) ? startRaw : 1;
  const indent = "  ".repeat(depth);

  return items
    .map((item, idx) => {
      const prefix = isOrdered ? `${start + idx}. ` : "- ";
      const children = item.content ?? [];
      if (children.length === 0) return `${indent}${prefix}`;
      return children
        .map((child, childIdx) => {
          if (child.type === "bulletList" || child.type === "orderedList") {
            return serializeListToMarkdown(child, depth + 1);
          }
          const text = serializeBlockToMarkdown(child, depth).trimEnd();
          if (childIdx === 0) return `${indent}${prefix}${text}`;
          const pad = " ".repeat(indent.length + prefix.length);
          return text
            .split("\n")
            .map((line) => `${pad}${line}`)
            .join("\n");
        })
        .join("\n");
    })
    .join("\n");
}

function serializeBlockToMarkdown(node: JSONContent, depth = 0): string {
  switch (node.type) {
    case "heading":
      return `${"#".repeat(clampHeadingLevel(node.attrs?.level))} ${serializeInlineToMarkdown(node.content)}`.trimEnd();
    case "paragraph":
      return serializeInlineToMarkdown(node.content);
    case "bulletList":
    case "orderedList":
      return serializeListToMarkdown(node, depth);
    case "blockquote": {
      const inner = (node.content ?? [])
        .map((child) => serializeBlockToMarkdown(child, depth))
        .join("\n\n");
      return inner
        .split("\n")
        .map((line) => (line.length > 0 ? `> ${line}` : ">"))
        .join("\n");
    }
    case "codeBlock": {
      const lang = typeof node.attrs?.language === "string" ? node.attrs.language.trim() : "";
      const code = (node.content ?? []).map((child) => child.text ?? "").join("");
      const fence = code.includes("```") ? "````" : "```";
      return `${fence}${lang}\n${code}\n${fence}`;
    }
    case "horizontalRule":
      return "---";
    case "sceneBreak":
      return "***";
    default:
      return serializeInlineToMarkdown(node.content);
  }
}

export function serializeToMarkdown(contentJSON: JSONContent): string {
  const blocks = contentJSON.content ?? [];
  if (blocks.length === 0) return "";
  return blocks
    .map((block) => serializeBlockToMarkdown(block, 0))
    .join("\n\n")
    .trimEnd();
}

function extractInlinePlainText(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((node) => {
      if (node.type === "text") return node.text ?? "";
      if (node.type === "hardBreak") return "\n";
      return extractInlinePlainText(node.content);
    })
    .join("");
}

function extractBlockPlainText(node: JSONContent): string {
  if (node.type === "bulletList" || node.type === "orderedList") {
    return (node.content ?? [])
      .map((item) => (item.content ?? []).map(extractBlockPlainText).join("\n"))
      .join("\n");
  }
  if (node.type === "blockquote") {
    return (node.content ?? []).map(extractBlockPlainText).join("\n\n");
  }
  if (node.type === "codeBlock") {
    return (node.content ?? []).map((child) => child.text ?? "").join("");
  }
  if (node.type === "horizontalRule" || node.type === "sceneBreak") {
    return "***";
  }
  return extractInlinePlainText(node.content);
}

export function extractPlainText(contentJSON: JSONContent): string {
  const blocks = contentJSON.content ?? [];
  if (blocks.length === 0) return "";
  return blocks
    .map(extractBlockPlainText)
    .filter((segment) => segment.length > 0)
    .join("\n\n");
}

function serializeInlineToHtml(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "<br />";
      if (node.type !== "text") return serializeInlineToHtml(node.content);
      let html = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) {
        if (mark.type === "code") html = `<code>${html}</code>`;
        else if (mark.type === "bold") html = `<strong>${html}</strong>`;
        else if (mark.type === "italic") html = `<em>${html}</em>`;
        else if (mark.type === "underline") html = `<u>${html}</u>`;
        else if (mark.type === "strike") html = `<s>${html}</s>`;
        else if (mark.type === "highlight") html = `<mark>${html}</mark>`;
        else if (mark.type === "link") {
          const href = sanitizeHref(mark.attrs?.href);
          if (href) html = `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${html}</a>`;
        }
      }
      return html;
    })
    .join("");
}

function serializeBlockToHtml(node: JSONContent): string {
  switch (node.type) {
    case "heading": {
      const level = clampHeadingLevel(node.attrs?.level);
      return `<h${level}>${serializeInlineToHtml(node.content)}</h${level}>`;
    }
    case "paragraph":
      return `<p>${serializeInlineToHtml(node.content) || "&nbsp;"}</p>`;
    case "bulletList": {
      const items = (node.content ?? [])
        .map((item) => `<li>${(item.content ?? []).map(serializeBlockToHtml).join("")}</li>`)
        .join("");
      return `<ul>${items}</ul>`;
    }
    case "orderedList": {
      const startRaw = node.attrs?.start;
      const startAttr =
        typeof startRaw === "number" && startRaw !== 1 ? ` start="${Math.round(startRaw)}"` : "";
      const items = (node.content ?? [])
        .map((item) => `<li>${(item.content ?? []).map(serializeBlockToHtml).join("")}</li>`)
        .join("");
      return `<ol${startAttr}>${items}</ol>`;
    }
    case "blockquote":
      return `<blockquote>${(node.content ?? []).map(serializeBlockToHtml).join("")}</blockquote>`;
    case "codeBlock": {
      const code = (node.content ?? []).map((child) => child.text ?? "").join("");
      return `<pre><code>${escapeHtml(code)}</code></pre>`;
    }
    case "horizontalRule":
      return "<hr />";
    case "sceneBreak":
      return '<p class="scene-break" aria-hidden="true">* * *</p>';
    default:
      return `<p>${serializeInlineToHtml(node.content)}</p>`;
  }
}

export function serializeToHtml(doc: Doc, themeMode: ThemeMode): string {
  const palette =
    themeMode === "paper"
      ? {
          scheme: "light",
          bg: "#f6f0e2",
          panel: "#fffbf2",
          text: "#2a2620",
          muted: "#5c574b",
          accent: "#9a5d0c",
          border: "rgba(42, 38, 32, 0.14)",
          codeBg: "rgba(42, 38, 32, 0.06)",
        }
      : {
          scheme: "dark",
          bg: "#0b1020",
          panel: "#111729",
          text: "#f2ead9",
          muted: "#a8a290",
          accent: "#f5b85c",
          border: "rgba(242, 234, 217, 0.14)",
          codeBg: "rgba(242, 234, 217, 0.08)",
        };

  const bodyHtml = (doc.contentJSON.content ?? []).map(serializeBlockToHtml).join("\n    ");
  const safeTitle = escapeHtml(doc.title || "Untitled");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root { color-scheme: ${palette.scheme}; }
    body { margin: 0; padding: 2.5rem 1.25rem; background: ${palette.bg}; color: ${palette.text}; font-family: Georgia, serif; font-size: 18px; line-height: 1.7; }
    main { max-width: 68ch; margin: 0 auto; padding: 2.5rem; background: ${palette.panel}; border: 1px solid ${palette.border}; border-radius: 12px; }
    h1, h2, h3 { line-height: 1.3; margin-top: 1.5em; margin-bottom: 0.6em; }
    h1:first-child { margin-top: 0; }
    a { color: ${palette.accent}; }
    blockquote { margin: 1.25rem 0; padding: 0.25rem 1rem; border-left: 3px solid ${palette.accent}; color: ${palette.muted}; }
    code { font-family: "Courier New", monospace; font-size: 0.9em; background: ${palette.codeBg}; padding: 0.1em 0.35em; border-radius: 4px; }
    pre { background: ${palette.codeBg}; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    pre code { background: transparent; padding: 0; }
    hr { border: 0; border-top: 1px solid ${palette.border}; margin: 2rem 0; }
    .scene-break { text-align: center; letter-spacing: 0.4em; color: ${palette.muted}; }
  </style>
</head>
<body>
  <main>
    ${bodyHtml}
  </main>
</body>
</html>
`;
}

export async function exportDoc(
  doc: Doc,
  format: ExportFormat,
  themeMode: ThemeMode,
): Promise<void> {
  const adapter = getStorageAdapter();
  if (format === "pdf") {
    adapter.printDocument();
    return;
  }

  const map = {
    md: { mimeType: "text/markdown;charset=utf-8", content: serializeToMarkdown(doc.contentJSON) },
    txt: {
      mimeType: "text/plain;charset=utf-8",
      content: doc.plainText || extractPlainText(doc.contentJSON),
    },
    html: { mimeType: "text/html;charset=utf-8", content: serializeToHtml(doc, themeMode) },
  };

  await adapter.downloadFile({
    filename: buildExportFilename(doc.title, format),
    mimeType: map[format].mimeType,
    content: map[format].content,
  });
}
