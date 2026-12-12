// =============================================
// exportImportBackup.test.ts - Export, import, and backup/restore test suite
// =============================================
import type { JSONContent } from "@tiptap/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBackupPayload,
  restoreBackup,
  shouldShowBackupReminder,
  validateBackupText,
} from "@/lib/backup";
import { LanternDatabase, loadSettings, saveSettings } from "@/lib/db";
import {
  buildExportFilename,
  exportDoc,
  serializeToHtml,
  serializeToMarkdown,
  slugifyTitle,
} from "@/lib/export";
import {
  MAX_IMPORT_BYTES,
  parseMarkdownToJSON,
  validateAndParseImportFile,
} from "@/lib/import";
import {
  setStorageAdapter,
  webStorageAdapter,
  type FileExportRequest,
  type StorageAdapter,
} from "@/lib/storage";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SETTINGS,
  type Doc,
  type Project,
  type Snapshot,
} from "@/types/lantern";

function makeDoc(overrides: Partial<Doc> = {}): Doc {
  const now = Date.UTC(2026, 11, 12, 10, 0, 0);
  return {
    id: overrides.id ?? crypto.randomUUID(),
    title: overrides.title ?? "Evening Notes",
    mode: overrides.mode ?? "essay",
    contentJSON: overrides.contentJSON ?? {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world." }] }],
    },
    plainText: overrides.plainText ?? "Hello world.",
    wordCount: overrides.wordCount ?? 2,
    projectId: overrides.projectId ?? null,
    order: overrides.order ?? 0,
    revision: overrides.revision ?? 1,
    deletedAt: overrides.deletedAt ?? null,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

afterEach(() => {
  setStorageAdapter(webStorageAdapter);
});

describe("export serializers and filenames", () => {
  it("slugifies titles and builds dated export filenames", () => {
    expect(slugifyTitle("Cafe Rain: Chapter 1!")).toBe("cafe-rain-chapter-1");
    expect(slugifyTitle("   ")).toBe("untitled");
    expect(slugifyTitle("Crème Brûlée Notes")).toBe("creme-brulee-notes");

    const fixedDate = new Date(2026, 11, 12);
    expect(buildExportFilename("My Great Novel", "md", fixedDate)).toBe(
      "my-great-novel-2026-12-12.md",
    );
  });

  it("round-trips rich markdown through serializeToMarkdown and parseMarkdownToJSON", () => {
    const richDoc: JSONContent = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Lantern Guide" }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Formatting" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Try " },
            { type: "text", text: "bold", marks: [{ type: "bold" }] },
            { type: "text", text: ", " },
            { type: "text", text: "italic", marks: [{ type: "italic" }] },
            { type: "text", text: ", " },
            { type: "text", text: "strike", marks: [{ type: "strike" }] },
            { type: "text", text: ", " },
            { type: "text", text: "code()", marks: [{ type: "code" }] },
            { type: "text", text: ", and " },
            {
              type: "text",
              text: "a link",
              marks: [{ type: "link", attrs: { href: "https://example.com" } }],
            },
            { type: "text", text: "." },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "First bullet" }] }],
            },
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Second bullet" }] }],
            },
          ],
        },
        {
          type: "orderedList",
          attrs: { start: 1 },
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Step one" }] }],
            },
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Step two" }] }],
            },
          ],
        },
        {
          type: "blockquote",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "A quiet room helps." }] },
          ],
        },
        {
          type: "codeBlock",
          attrs: { language: "ts" },
          content: [{ type: "text", text: "const x = 42;" }],
        },
        { type: "horizontalRule" },
      ],
    };

    const markdown = serializeToMarkdown(richDoc);
    expect(markdown).toContain("# Lantern Guide");
    expect(markdown).toContain("## Formatting");
    expect(markdown).toContain("**bold**");
    expect(markdown).toContain("*italic*");
    expect(markdown).toContain("~~strike~~");
    expect(markdown).toContain("`code()`");
    expect(markdown).toContain("[a link](https://example.com)");
    expect(markdown).toContain("- First bullet");
    expect(markdown).toContain("1. Step one");
    expect(markdown).toContain("> A quiet room helps.");
    expect(markdown).toContain("```ts\nconst x = 42;\n```");
    expect(markdown).toContain("---");

    const parsed = parseMarkdownToJSON(markdown);
    expect(parsed.title).toBe("Lantern Guide");
    const reserialized = serializeToMarkdown(parsed.contentJSON);
    expect(reserialized).toBe(markdown);
  });

  it("escapes HTML and removes javascript links in standalone HTML export", () => {
    const doc = makeDoc({
      title: 'Draft <script>alert("x")</script>',
      contentJSON: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "Safe <b>text</b> & " },
              {
                type: "text",
                text: "bad link",
                marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
              },
            ],
          },
        ],
      },
    });

    const htmlNight = serializeToHtml(doc, "night");
    expect(htmlNight).toContain("<!DOCTYPE html>");
    expect(htmlNight).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(htmlNight).toContain("&lt;b&gt;text&lt;/b&gt; &amp;");
    expect(htmlNight).not.toContain("javascript:alert");
    expect(htmlNight).toContain("color-scheme: dark");

    const htmlPaper = serializeToHtml(doc, "paper");
    expect(htmlPaper).toContain("color-scheme: light");
  });

  it("routes exportDoc calls through the active StorageAdapter", async () => {
    const downloads: FileExportRequest[] = [];
    const printSpy = vi.fn();
    const adapter: StorageAdapter = {
      runtime: "web",
      async downloadFile(req) {
        downloads.push(req);
      },
      printDocument: printSpy,
      async copyText() {
        return true;
      },
    };
    setStorageAdapter(adapter);

    const doc = makeDoc({ title: "Night Walk", plainText: "Under stars." });
    await exportDoc(doc, "md", "night");
    await exportDoc(doc, "txt", "night");
    await exportDoc(doc, "html", "paper");
    await exportDoc(doc, "pdf", "night");

    expect(downloads).toHaveLength(3);
    expect(downloads[0]?.filename).toMatch(/^night-walk-\d{4}-\d{2}-\d{2}\.md$/);
    expect(downloads[1]?.filename).toMatch(/^night-walk-\d{4}-\d{2}-\d{2}\.txt$/);
    expect(downloads[2]?.filename).toMatch(/^night-walk-\d{4}-\d{2}-\d{2}\.html$/);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

describe("import parsing and boundary validation", () => {
  it("strips raw HTML tags and script payloads during markdown import", () => {
    const raw = [
      "# Safe Title",
      "",
      '<script>window.pwned = true;</script><img src="x" onerror="alert(1)" />',
      "Hello <div class=\"box\">world</div> and <b>friends</b>.",
    ].join("\n");

    const parsed = parseMarkdownToJSON(raw);
    expect(parsed.title).toBe("Safe Title");
    expect(parsed.plainText).not.toContain("script");
    expect(parsed.plainText).not.toContain("onerror");
    expect(parsed.plainText).not.toContain("<div");
    expect(parsed.plainText).toContain("Hello world and friends.");
  });

  it("rejects files over 5 MB with a calm error naming the file", async () => {
    const oversizedBytes = new Uint8Array(MAX_IMPORT_BYTES + 1);
    oversizedBytes.fill(97);
    const bigFile = new File([oversizedBytes], "giant-draft.md", { type: "text/markdown" });

    const result = await validateAndParseImportFile(bigFile);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("giant-draft.md");
      expect(result.error).toContain("5 MB");
    }
  });

  it("rejects unsupported extensions and invalid UTF-8 bytes", async () => {
    const pdfFile = new File(["%PDF-1.7"], "notes.pdf", { type: "application/pdf" });
    const badExt = await validateAndParseImportFile(pdfFile);
    expect(badExt.ok).toBe(false);
    if (!badExt.ok) {
      expect(badExt.error).toContain("notes.pdf");
    }

    const invalidUtf8 = new File([new Uint8Array([0xff, 0xfe, 0xfd])], "broken.txt", {
      type: "text/plain",
    });
    const badUtf8 = await validateAndParseImportFile(invalidUtf8);
    expect(badUtf8.ok).toBe(false);
    if (!badUtf8.ok) {
      expect(badUtf8.error).toContain("broken.txt");
      expect(badUtf8.error).toContain("UTF-8");
    }
  });

  it("falls back to filename without extension when markdown has no H1", async () => {
    const mdFile = new File(["Just a quiet paragraph."], "rainy-evening.md", {
      type: "text/markdown",
    });
    const result = await validateAndParseImportFile(mdFile);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.title).toBe("rainy-evening");
      expect(result.wordCount).toBe(4);
    }
  });
});

describe("backup validation, merge conflict safety, reminder, and round-trip", () => {
  it("rejects malformed JSON, wrong format, and future backup versions", () => {
    expect(validateBackupText("{bad json").ok).toBe(false);
    expect(validateBackupText(JSON.stringify({ format: "other", version: 1 })).ok).toBe(false);

    const futureVersion = validateBackupText(
      JSON.stringify({
        format: "lantern-backup",
        version: 2,
        exportedAt: Date.now(),
        appVersion: "1.0.0",
        docs: [],
        projects: [],
        snapshots: [],
        settings: DEFAULT_SETTINGS,
      }),
    );
    expect(futureVersion.ok).toBe(false);
    if (!futureVersion.ok) {
      expect(futureVersion.error).toContain("newer");
    }
  });

  it("computes backup reminder visibility from activeWriteDays, elapsed days, and dismissal", () => {
    const now = Date.UTC(2026, 11, 15, 12, 0, 0);
    const dayMs = 24 * 60 * 60 * 1000;

    // 3 distinct days and >= 7 days since first day -> true
    expect(
      shouldShowBackupReminder(
        {
          ...DEFAULT_SETTINGS,
          backup: {
            lastBackupAt: null,
            reminderDismissedAt: null,
            activeWriteDays: ["2026-12-01", "2026-12-05", "2026-12-10"],
          },
        },
        now,
      ),
    ).toBe(true);

    // Fewer than 3 distinct days -> false
    expect(
      shouldShowBackupReminder(
        {
          ...DEFAULT_SETTINGS,
          backup: {
            lastBackupAt: null,
            reminderDismissedAt: null,
            activeWriteDays: ["2026-12-01", "2026-12-01", "2026-12-10"],
          },
        },
        now,
      ),
    ).toBe(false);

    // Dismissed within 7 days -> false
    expect(
      shouldShowBackupReminder(
        {
          ...DEFAULT_SETTINGS,
          backup: {
            lastBackupAt: null,
            reminderDismissedAt: now - 2 * dayMs,
            activeWriteDays: ["2026-12-01", "2026-12-05", "2026-12-10"],
          },
        },
        now,
      ),
    ).toBe(false);

    // Last backup < 7 days ago -> false
    expect(
      shouldShowBackupReminder(
        {
          ...DEFAULT_SETTINGS,
          backup: {
            lastBackupAt: now - 5 * dayMs,
            reminderDismissedAt: null,
            activeWriteDays: ["2026-12-11", "2026-12-12", "2026-12-13"],
          },
        },
        now,
      ),
    ).toBe(false);
  });

  it("preserves losing versions as before-backup-restore snapshots during merge", async () => {
    const testDb = new LanternDatabase(`lantern-merge-${crypto.randomUUID()}`);
    const baseTime = Date.UTC(2026, 11, 10, 12, 0, 0);

    const localOlder = makeDoc({
      id: "doc-backup-wins",
      title: "Local Older",
      plainText: "Old local text",
      updatedAt: baseTime,
    });
    const localNewer = makeDoc({
      id: "doc-local-wins",
      title: "Local Newer",
      plainText: "Fresh local text",
      updatedAt: baseTime + 10_000,
    });
    const localOnly = makeDoc({
      id: "doc-local-only",
      title: "Untouched Local",
      plainText: "Stay safe",
      updatedAt: baseTime,
    });
    await testDb.docs.bulkPut([localOlder, localNewer, localOnly]);

    const backupPayload = {
      format: "lantern-backup" as const,
      version: 1 as const,
      exportedAt: baseTime + 20_000,
      appVersion: "0.1.0",
      docs: [
        makeDoc({
          id: "doc-backup-wins",
          title: "Backup Newer",
          plainText: "Newer backup text",
          updatedAt: baseTime + 5_000,
        }),
        makeDoc({
          id: "doc-local-wins",
          title: "Backup Stale",
          plainText: "Older backup text",
          updatedAt: baseTime,
        }),
        makeDoc({
          id: "doc-brand-new",
          title: "Imported From Backup",
          plainText: "Added doc",
          updatedAt: baseTime,
        }),
      ],
      projects: [],
      snapshots: [],
      settings: structuredClone(DEFAULT_SETTINGS),
    };

    const result = await restoreBackup(backupPayload, "merge", testDb);
    expect(result.mergedDocs).toBe(2);
    expect(result.keptLocalDocs).toBe(2);
    expect(result.snapshotsSaved).toBe(2);

    const afterBackupWins = await testDb.docs.get("doc-backup-wins");
    const afterLocalWins = await testDb.docs.get("doc-local-wins");
    const afterLocalOnly = await testDb.docs.get("doc-local-only");
    const afterBrandNew = await testDb.docs.get("doc-brand-new");

    expect(afterBackupWins?.plainText).toBe("Newer backup text");
    expect(afterLocalWins?.plainText).toBe("Fresh local text");
    expect(afterLocalOnly?.plainText).toBe("Stay safe");
    expect(afterBrandNew?.plainText).toBe("Added doc");

    const conflictSnaps = await testDb.snapshots.toArray();
    expect(conflictSnaps).toHaveLength(2);
    expect(conflictSnaps.every((s) => s.reason === "before-backup-restore")).toBe(true);

    await testDb.delete();
  });

  it("round-trips docs (including Trash), projects, snapshots, and settings into a fresh DB", async () => {
    const sourceDb = new LanternDatabase(`lantern-src-${crypto.randomUUID()}`);
    const targetDb = new LanternDatabase(`lantern-dst-${crypto.randomUUID()}`);
    const now = Date.UTC(2026, 11, 12, 12, 0, 0);

    const activeDoc = makeDoc({ id: "doc-1", title: "Chapter One", projectId: "proj-1" });
    const trashedDoc = makeDoc({ id: "doc-2", title: "Cut Scene", deletedAt: now - 1000 });
    const project: Project = {
      id: "proj-1",
      title: "The Night Atlas",
      revision: 2,
      deletedAt: null,
      createdAt: now - 5000,
      updatedAt: now,
    };
    const snapshot: Snapshot = {
      id: "snap-1",
      docId: "doc-1",
      contentJSON: activeDoc.contentJSON,
      wordCount: activeDoc.wordCount,
      reason: "before-restore",
      createdAt: now - 2000,
    };
    const customSettings = {
      ...structuredClone(DEFAULT_SETTINGS),
      sceneId: "night-forest" as const,
      themeMode: "paper" as const,
      panelOpacity: 0.88,
    };

    await sourceDb.docs.bulkPut([activeDoc, trashedDoc]);
    await sourceDb.projects.put(project);
    await sourceDb.snapshots.put(snapshot);
    await saveSettings(customSettings, sourceDb);

    const payload = await createBackupPayload({ includeSnapshots: true, database: sourceDb });
    const serialized = JSON.stringify(payload);
    const validated = validateBackupText(serialized);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.summary).toEqual({
      docs: 2,
      projects: 1,
      snapshots: 1,
      exportedAt: payload.exportedAt,
    });

    await restoreBackup(validated.payload, "replace", targetDb);

    expect(await targetDb.docs.toArray()).toEqual([activeDoc, trashedDoc]);
    expect(await targetDb.projects.toArray()).toEqual([project]);
    expect(await targetDb.snapshots.toArray()).toEqual([snapshot]);
    expect(await loadSettings(targetDb)).toEqual(customSettings);

    await sourceDb.delete();
    await targetDb.delete();
  });
});
