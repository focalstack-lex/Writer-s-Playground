// =============================================
// useDocuments.ts - Zustand document library, Trash, snapshot, and import store
// =============================================
import type { JSONContent } from "@tiptap/react";
import { create } from "zustand";
import { db, loadSettings, requestPersistentStorage, saveSettings } from "@/lib/db";
import { extractPlainText } from "@/lib/export";
import { countWords, validateAndParseImportFile } from "@/lib/import";
import { saveSnapshot } from "@/lib/snapshots";
import { getBlankDocumentContent, getModeTemplate } from "@/lib/templates";
import {
  CURRENT_SCHEMA_VERSION,
  type BinderSection,
  type Doc,
  type Snapshot,
  type SnapshotReason,
  type WritingMode,
} from "@/types/lantern";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface CreateDocOptions {
  title?: string;
  blank?: boolean;
  contentJSON?: JSONContent;
  plainText?: string;
  wordCount?: number;
  projectId?: string | null;
  section?: BinderSection;
}

export interface SaveDocContentPayload {
  contentJSON: JSONContent;
  plainText: string;
  wordCount: number;
  title?: string;
}

export interface ImportDocsSummary {
  imported: Doc[];
  errors: string[];
}

export interface DocumentsState {
  docs: Doc[];
  trashedDocs: Doc[];
  activeDocId: string | null;
  loaded: boolean;
  loadAll: () => Promise<void>;
  createDoc: (mode: WritingMode, options?: CreateDocOptions) => Promise<Doc>;
  setActiveDoc: (id: string | null) => void;
  saveDocContent: (id: string, payload: SaveDocContentPayload) => Promise<Doc | null>;
  renameDoc: (id: string, title: string) => Promise<void>;
  reorderDoc: (id: string, direction: "up" | "down") => Promise<void>;
  changeDocMode: (id: string, mode: WritingMode) => Promise<void>;
  softDeleteDoc: (id: string) => Promise<void>;
  restoreDoc: (id: string) => Promise<void>;
  permanentlyDeleteDoc: (id: string) => Promise<void>;
  purgeExpiredTrash: (now?: number) => Promise<number>;
  takeSnapshot: (docId: string, reason: SnapshotReason) => Promise<Snapshot | null>;
  restoreFromSnapshot: (docId: string, snapshotId: string) => Promise<Doc | null>;
  importDocFiles: (files: FileList | File[]) => Promise<ImportDocsSummary>;
}

function buildStarterTemplate(mode: WritingMode): { title: string; contentJSON: JSONContent } {
  return getModeTemplate(mode);
}

const sortUpdatedDesc = (items: Doc[]): Doc[] => [...items].sort((a, b) => b.updatedAt - a.updatedAt);
const sortDeletedDesc = (items: Doc[]): Doc[] =>
  [...items].sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));

async function recordActiveWriteDay(): Promise<void> {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const settings = await loadSettings(db);
    if (!settings.backup.activeWriteDays.includes(todayKey)) {
      await saveSettings(
        {
          ...settings,
          backup: { ...settings.backup, activeWriteDays: [...settings.backup.activeWriteDays, todayKey] },
        },
        db,
      );
    }
  } catch (error) {
    console.warn("Could not record active writing day:", error);
  }
}

let persistentStorageRequested = false;

export const useDocuments = create<DocumentsState>((set, get) => ({
  docs: [],
  trashedDocs: [],
  activeDocId: null,
  loaded: false,

  async loadAll() {
    await get().purgeExpiredTrash();
    const all = await db.docs.toArray();
    set({
      docs: sortUpdatedDesc(all.filter((doc) => doc.deletedAt === null)),
      trashedDocs: sortDeletedDesc(all.filter((doc) => doc.deletedAt !== null)),
      loaded: true,
    });
  },

  async createDoc(mode, options) {
    const existingCount = await db.docs.count();
    if (!persistentStorageRequested || existingCount === 0) {
      persistentStorageRequested = true;
      void requestPersistentStorage();
    }

    const now = Date.now();
    let title = options?.title?.trim() ?? "";
    let contentJSON: JSONContent;

    if (options?.contentJSON) {
      contentJSON = structuredClone(options.contentJSON);
      if (!title) title = "Untitled";
    } else if (options?.blank) {
      contentJSON = getBlankDocumentContent();
      if (!title) title = "Untitled";
    } else {
      const starter = buildStarterTemplate(mode);
      contentJSON = starter.contentJSON;
      if (!title) title = starter.title;
    }

    const plainText = options?.plainText ?? extractPlainText(contentJSON);
    const section: BinderSection = options?.section ?? "body";
    const sectionDocs = get().docs.filter((doc) => (doc.section ?? "body") === section);
    const maxOrder = sectionDocs.reduce((acc, doc) => Math.max(acc, doc.order), -1);
    const newDoc: Doc = {
      id: crypto.randomUUID(),
      title,
      mode,
      contentJSON,
      plainText,
      wordCount: options?.wordCount ?? countWords(plainText),
      projectId: options?.projectId ?? null,
      section,
      order: maxOrder + 1,
      revision: 1,
      deletedAt: null,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: now,
      updatedAt: now,
    };

    await db.docs.put(newDoc);
    set((state) => ({
      docs: sortUpdatedDesc([newDoc, ...state.docs]),
      activeDocId: newDoc.id,
      loaded: true,
    }));
    return newDoc;
  },

  setActiveDoc(id) {
    set({ activeDocId: id });
  },

  async saveDocContent(id, payload) {
    const existing = get().docs.find((item) => item.id === id) ?? (await db.docs.get(id));
    if (!existing) return null;

    const updated: Doc = {
      ...existing,
      title: payload.title !== undefined ? payload.title.trim() || "Untitled" : existing.title,
      contentJSON: structuredClone(payload.contentJSON),
      plainText: payload.plainText,
      wordCount: payload.wordCount,
      revision: existing.revision + 1,
      updatedAt: Date.now(),
    };

    await db.docs.put(updated);
    if (payload.wordCount > 0) void recordActiveWriteDay();

    set((state) => ({
      docs: sortUpdatedDesc(
        state.docs.some((item) => item.id === id)
          ? state.docs.map((item) => (item.id === id ? updated : item))
          : [updated, ...state.docs],
      ),
    }));
    return updated;
  },

  async renameDoc(id, title) {
    const existing = get().docs.find((item) => item.id === id) ?? (await db.docs.get(id));
    if (!existing) return;
    const updated: Doc = {
      ...existing,
      title: title.trim() || "Untitled",
      revision: existing.revision + 1,
      updatedAt: Date.now(),
    };
    await db.docs.put(updated);
    set((state) => ({
      docs: sortUpdatedDesc(state.docs.map((item) => (item.id === id ? updated : item))),
    }));
  },

  async reorderDoc(id, direction) {
    const docs = get().docs;
    const target = docs.find((item) => item.id === id);
    if (!target) return;
    const targetSection: BinderSection = target.section ?? "body";
    const group = docs
      .filter((item) => (item.section ?? "body") === targetSection)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    const index = group.findIndex((item) => item.id === id);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapIndex < 0 || swapIndex >= group.length) return;

    const reordered = [...group];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(swapIndex, 0, moved);

    const now = Date.now();
    const updatedMap = new Map<string, Doc>();
    reordered.forEach((doc, idx) => {
      if (doc.order !== idx) {
        updatedMap.set(doc.id, { ...doc, order: idx, revision: doc.revision + 1, updatedAt: now });
      }
    });
    if (updatedMap.size === 0) return;

    await db.docs.bulkPut([...updatedMap.values()]);
    set((state) => ({
      docs: state.docs.map((item) => updatedMap.get(item.id) ?? item),
    }));
  },

  async changeDocMode(id, mode) {
    const existing = get().docs.find((item) => item.id === id) ?? (await db.docs.get(id));
    if (!existing || existing.mode === mode) return;
    await saveSnapshot(existing, "before-mode-change", db);
    const updated: Doc = {
      ...existing,
      mode,
      revision: existing.revision + 1,
      updatedAt: Date.now(),
    };
    await db.docs.put(updated);
    set((state) => ({
      docs: sortUpdatedDesc(state.docs.map((item) => (item.id === id ? updated : item))),
    }));
  },

  async softDeleteDoc(id) {
    const existing = get().docs.find((item) => item.id === id) ?? (await db.docs.get(id));
    if (!existing) return;
    const now = Date.now();
    const trashed: Doc = { ...existing, deletedAt: now, updatedAt: now, revision: existing.revision + 1 };
    await db.docs.put(trashed);
    set((state) => ({
      docs: state.docs.filter((item) => item.id !== id),
      trashedDocs: sortDeletedDesc([trashed, ...state.trashedDocs.filter((item) => item.id !== id)]),
      activeDocId: state.activeDocId === id ? null : state.activeDocId,
    }));
  },

  async restoreDoc(id) {
    const existing = get().trashedDocs.find((item) => item.id === id) ?? (await db.docs.get(id));
    if (!existing) return;
    const restored: Doc = {
      ...existing,
      deletedAt: null,
      updatedAt: Date.now(),
      revision: existing.revision + 1,
    };
    await db.docs.put(restored);
    set((state) => ({
      trashedDocs: state.trashedDocs.filter((item) => item.id !== id),
      docs: sortUpdatedDesc([restored, ...state.docs.filter((item) => item.id !== id)]),
    }));
  },

  async permanentlyDeleteDoc(id) {
    await db.transaction("rw", db.docs, db.snapshots, async () => {
      await db.docs.delete(id);
      await db.snapshots.where("docId").equals(id).delete();
    });
    set((state) => ({
      docs: state.docs.filter((item) => item.id !== id),
      trashedDocs: state.trashedDocs.filter((item) => item.id !== id),
      activeDocId: state.activeDocId === id ? null : state.activeDocId,
    }));
  },

  async purgeExpiredTrash(now = Date.now()) {
    const cutoff = now - THIRTY_DAYS_MS;
    const trashed = await db.docs.where("deletedAt").above(0).toArray();
    const expiredIds = trashed
      .filter((doc) => doc.deletedAt !== null && doc.deletedAt <= cutoff)
      .map((doc) => doc.id);
    if (expiredIds.length === 0) return 0;

    await db.transaction("rw", db.docs, db.snapshots, async () => {
      await db.docs.bulkDelete(expiredIds);
      for (const expiredId of expiredIds) {
        await db.snapshots.where("docId").equals(expiredId).delete();
      }
    });
    const expiredSet = new Set(expiredIds);
    set((state) => ({ trashedDocs: state.trashedDocs.filter((item) => !expiredSet.has(item.id)) }));
    return expiredIds.length;
  },

  async takeSnapshot(docId, reason) {
    const existing = get().docs.find((item) => item.id === docId) ?? (await db.docs.get(docId));
    return existing ? saveSnapshot(existing, reason, db) : null;
  },

  async restoreFromSnapshot(docId, snapshotId) {
    const [currentDoc, targetSnapshot] = await Promise.all([
      db.docs.get(docId),
      db.snapshots.get(snapshotId),
    ]);
    if (!currentDoc || !targetSnapshot || targetSnapshot.docId !== docId) return null;

    await saveSnapshot(currentDoc, "before-restore", db);
    const restoredContent = structuredClone(targetSnapshot.contentJSON);
    const plainText = extractPlainText(restoredContent);
    const updated: Doc = {
      ...currentDoc,
      contentJSON: restoredContent,
      plainText,
      wordCount: countWords(plainText),
      revision: currentDoc.revision + 1,
      updatedAt: Date.now(),
    };
    await db.docs.put(updated);
    set((state) => ({
      docs: sortUpdatedDesc(state.docs.map((item) => (item.id === docId ? updated : item))),
    }));
    return updated;
  },

  async importDocFiles(files) {
    const imported: Doc[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files)) {
      const result = await validateAndParseImportFile(file);
      if (!result.ok) {
        errors.push(result.error);
        continue;
      }
      imported.push(
        await get().createDoc("essay", {
          title: result.title,
          contentJSON: result.contentJSON,
          plainText: result.plainText,
          wordCount: result.wordCount,
        }),
      );
    }
    return { imported, errors };
  },
}));
