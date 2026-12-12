#!/usr/bin/env node
// =============================================
// generate-code-map.mjs - Agent Navigation Map Generator
// =============================================
// Emits docs/CODE_MAP.md so any agent can locate a file and line directly
// instead of sweeping the repository. Zero external dependencies.
//
// Usage:
//   node scripts/generate-code-map.mjs            write docs/CODE_MAP.md
//   node scripts/generate-code-map.mjs --check    exit 1 if committed map is stale
//   node scripts/generate-code-map.mjs --stdout   print without writing

import { readdirSync, readFileSync, statSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, relative, dirname, basename, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs", "CODE_MAP.md");
const ANCHOR_MIN_LINES = 300;

const args = new Set(process.argv.slice(2));
const CHECK = args.has("--check");
const STDOUT = args.has("--stdout");

const EXCLUDE_DIRS = new Set([
  "node_modules", ".git", ".github", ".superpowers", ".zcode",
  "vendor", "dist", "build", "scratch", "logs", "tmp", "temp",
  "coverage", "reports", "assets", "public",
]);
const EXCLUDE_RE = /(^|[\\/])(dist[-_].*|build-.*|cache)$/;
const KEEP_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".css", ".html"]);

function walk(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    // Directory is unreadable or vanished during walk; skip safely.
    return acc;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      if (EXCLUDE_RE.test(entry.name)) continue;
      if (entry.name.startsWith(".")) continue;
      walk(full, acc);
    } else if (entry.isFile()) {
      if (KEEP_EXT.has(extname(entry.name).toLowerCase())) acc.push(full);
    }
  }
  return acc;
}

const BANNER = /^[ \t]*(?:\/\/|\/\*|\*|--|<!--)[ \t]*[=*]{5,}/;

function stripCommentPrefix(s) {
  return s
    .replace(/^[ \t]*\/\/[ \t]?/, "")
    .replace(/^[ \t]*\/\*[ \t]?/, "")
    .replace(/^[ \t]*\*[ \t]?/, "")
    .replace(/^[ \t]*--[ \t]?/, "")
    .replace(/^[ \t]*<!--[ \t]?/, "")
    .replace(/[ \t]*\*\/[ \t]*$/, "")
    .replace(/[ \t]*-->[ \t]*$/, "")
    .trim();
}

function humanize(name) {
  const base = name.replace(/\.[^.]+$/, "").replace(/^[0-9]+[-_]/, "");
  return base.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function purposeOf(lines, file) {
  const limit = Math.min(lines.length, 12);
  for (let i = 0; i < limit; i++) {
    if (BANNER.test(lines[i])) {
      const next = lines[i + 1] !== undefined ? stripCommentPrefix(lines[i + 1]) : "";
      if (next && !BANNER.test(lines[i + 1])) {
        const name = basename(file);
        return next.replace(new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-:]\\s*"), "");
      }
    }
  }
  return humanize(basename(file));
}

const CODE_SYMBOL = /^[ \t]*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^[ \t]*(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:function\b|\()|^[ \t]*(?:export\s+)?(?:class|interface|type)\s+([A-Za-z_$][\w$]*)/;
const HTML_ID = /<[a-zA-Z][^>]*\sid="([A-Za-z0-9_-]+)"/;

function anchorsFor(file, lines) {
  const ext = extname(file).toLowerCase();
  const out = [];
  const seen = new Set();

  if (ext === ".ts" || ext === ".tsx" || ext === ".js" || ext === ".mjs" || ext === ".cjs") {
    lines.forEach((line, i) => {
      const match = line.match(CODE_SYMBOL);
      if (match) {
        const name = match[1] || match[2] || match[3];
        if (name && !seen.has(name)) {
          seen.add(name);
          out.push({ line: i + 1, label: name });
        }
      }
    });
  } else if (ext === ".css") {
    lines.forEach((line, i) => {
      if (BANNER.test(line)) {
        const title = lines[i + 1] !== undefined ? stripCommentPrefix(lines[i + 1]) : "";
        if (title && !BANNER.test(lines[i + 1]) && !seen.has(title)) {
          seen.add(title);
          out.push({ line: i + 1, label: title });
        }
      }
    });
  } else if (ext === ".html") {
    lines.forEach((line, i) => {
      const idMatch = line.match(HTML_ID);
      if (idMatch && !seen.has("#" + idMatch[1])) {
        seen.add("#" + idMatch[1]);
        out.push({ line: i + 1, label: "#" + idMatch[1] });
      }
    });
  }
  return out;
}

function areaOf(rel) {
  const parts = rel.split("/");
  if (parts.length === 1) return [".", parts[0]];
  if (parts[0] === "src" && parts[1] === "components" && parts.length > 3) {
    return ["src/components/" + parts[2], parts.slice(3).join("/")];
  }
  if (parts.length >= 3) return [parts.slice(0, 2).join("/"), parts.slice(2).join("/")];
  return [parts[0], parts[1]];
}

function build() {
  const files = walk(ROOT).sort();
  const records = [];

  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      // Skip unreadable file rather than aborting map generation.
      continue;
    }
    const lines = text.split(/\r?\n/);
    const rel = relative(ROOT, file).split(sep).join("/");
    records.push({
      rel,
      lines: lines.length,
      bytes: statSync(file).size,
      purpose: purposeOf(lines, file),
      anchors: anchorsFor(file, lines),
    });
  }

  const groups = new Map();
  for (const record of records) {
    const [area] = areaOf(record.rel);
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(record);
  }
  const areas = [...groups.keys()].sort();

  const linesOut = [];
  linesOut.push("# Code Map (Agent Navigation)");
  linesOut.push("");
  linesOut.push("Generated by `scripts/generate-code-map.mjs`. **Do not edit by hand.**");
  linesOut.push("Regenerate with `npm run map:code`. Verify freshness with `npm run map:code:check`.");
  linesOut.push("");
  linesOut.push("## Summary");
  linesOut.push("");
  const totalLines = records.reduce((acc, r) => acc + r.lines, 0);
  linesOut.push(`- Files indexed: ${records.length}`);
  linesOut.push(`- Total lines indexed: ${totalLines.toLocaleString("en-US")}`);
  linesOut.push(`- Anchor index emitted for files over ${ANCHOR_MIN_LINES} lines: ${records.filter((r) => r.lines > ANCHOR_MIN_LINES).length}`);
  linesOut.push("");
  linesOut.push("### Areas");
  linesOut.push("");
  linesOut.push("| Area | Files | Lines |");
  linesOut.push("|---|---:|---:|");
  for (const area of areas) {
    const items = groups.get(area);
    linesOut.push(`| \`${area}\` | ${items.length} | ${items.reduce((acc, r) => acc + r.lines, 0).toLocaleString("en-US")} |`);
  }
  linesOut.push("");

  for (const area of areas) {
    const items = groups.get(area).sort((a, b) => b.lines - a.lines);
    linesOut.push(`## ${area}`);
    linesOut.push("");
    linesOut.push("| File | Lines | Purpose |");
    linesOut.push("|---|---:|---|");
    for (const r of items) {
      const display = area !== "." && r.rel.startsWith(area + "/") ? r.rel.slice(area.length + 1) : r.rel;
      linesOut.push(`| \`${display}\` | ${r.lines} | ${r.purpose} |`);
    }
    linesOut.push("");
  }

  linesOut.push("## Anchor Index");
  linesOut.push("");
  const longFiles = records.filter((x) => x.lines > ANCHOR_MIN_LINES).sort((a, b) => b.lines - a.lines);
  if (longFiles.length === 0) {
    linesOut.push(`No files currently exceed ${ANCHOR_MIN_LINES} lines.`);
    linesOut.push("");
  } else {
    for (const r of longFiles) {
      if (!r.anchors.length) continue;
      linesOut.push(`### \`${r.rel}\` (${r.lines} lines)`);
      linesOut.push("");
      for (let i = 0; i < r.anchors.length; i += 3) {
        const cells = r.anchors.slice(i, i + 3).map((a) => `${a.line}: \`${a.label}\``);
        linesOut.push("- " + cells.join(" | "));
      }
      linesOut.push("");
    }
  }

  linesOut.push("## Entry Points");
  linesOut.push("");
  linesOut.push("- Bootstrap: `src/main.tsx` (local font imports, styles, React mount).");
  linesOut.push("- App shell: `src/app/App.tsx` (top bar, scene stage, writing panel, footer).");
  linesOut.push("- Contracts: `src/types/lantern.ts` (frozen Doc, Project, Snapshot, Settings, SceneId types).");
  linesOut.push("- Persistence: `src/lib/db.ts` (Dexie v1 schema) and `src/lib/storage.ts` (Tauri-ready file adapter).");
  linesOut.push("- Tokens: `src/styles/tokens.css` and `src/styles/scenes.css`.");
  linesOut.push("- Gates: `eslint-rules/lantern-invariants.js` and `scripts/verify-ui.mjs`.");
  linesOut.push("");

  const body = linesOut.join("\n");
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
  let commit = "working-tree";
  try {
    commit = execSync("git rev-parse --short HEAD", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    // Git may be absent in exported archives; keep default label.
  }

  const header = `<!-- code-map-sha: ${hash} | commit: ${commit} -->\n\n`;
  return { content: header + body, hash };
}

const { content, hash } = build();

if (STDOUT) {
  process.stdout.write(content);
  process.exit(0);
}

if (CHECK) {
  if (!existsSync(OUT)) {
    process.stderr.write("[FAIL] docs/CODE_MAP.md is missing. Run: npm run map:code\n");
    process.exit(1);
  }
  const existing = readFileSync(OUT, "utf8");
  const match = existing.match(/<!-- code-map-sha: ([a-f0-9]+)/);
  if (!match || match[1] !== hash) {
    process.stderr.write(`[FAIL] docs/CODE_MAP.md is stale (expected ${hash}, found ${match ? match[1] : "none"}). Run: npm run map:code\n`);
    process.exit(1);
  }
  process.stdout.write(`[PASS] docs/CODE_MAP.md is current (${hash}).\n`);
  process.exit(0);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, content, "utf8");
process.stdout.write(`[OK] Wrote docs/CODE_MAP.md (${hash}).\n`);
