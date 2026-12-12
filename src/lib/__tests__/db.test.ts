// =============================================
// db.test.ts - M0 Dexie schema, defaults, and opacity floor tests
// =============================================
import { describe, expect, it } from "vitest";
import { LanternDatabase, loadSettings, saveSettings } from "@/lib/db";
import { SCENES, getSceneById } from "@/lib/scenes";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SETTINGS,
  clampPanelOpacity,
  type Doc,
} from "@/types/lantern";

describe("Lantern M0 core contracts", () => {
  it("stores and queries docs with project and soft-delete indexes", async () => {
    const testDb = new LanternDatabase(`lantern-test-${crypto.randomUUID()}`);
    const now = Date.now();
    const activeDoc: Doc = {
      id: "doc-1",
      title: "Chapter One",
      mode: "fiction",
      contentJSON: { type: "doc", content: [] },
      plainText: "A quiet evening.",
      wordCount: 3,
      projectId: "proj-1",
      order: 1,
      revision: 1,
      deletedAt: null,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: now,
      updatedAt: now,
    };
    const trashedDoc: Doc = {
      ...activeDoc,
      id: "doc-2",
      title: "Old Draft",
      order: 2,
      deletedAt: now,
    };

    await testDb.docs.bulkPut([activeDoc, trashedDoc]);

    const trashed = await testDb.docs.where("deletedAt").above(0).toArray();
    expect(trashed.map((d) => d.id)).toEqual(["doc-2"]);

    const projectDocs = await testDb.docs
      .where("[projectId+order]")
      .between(["proj-1", 0], ["proj-1", 99])
      .toArray();
    expect(projectDocs.map((d) => d.id)).toEqual(["doc-1", "doc-2"]);

    await testDb.delete();
  });

  it("loads defaults and persists updated settings", async () => {
    const testDb = new LanternDatabase(`lantern-settings-${crypto.randomUUID()}`);
    const initial = await loadSettings(testDb);
    expect(initial.sceneId).toBe(DEFAULT_SETTINGS.sceneId);
    expect(initial.livingScene).toBe(true);

    await saveSettings({ ...initial, themeMode: "paper", sceneId: "night-forest" }, testDb);
    const reloaded = await loadSettings(testDb);
    expect(reloaded.themeMode).toBe("paper");
    expect(reloaded.sceneId).toBe("night-forest");

    await testDb.delete();
  });

  it("enforces contrast-safe panel opacity floors per theme", () => {
    expect(clampPanelOpacity(0.2, "night")).toBe(0.65);
    expect(clampPanelOpacity(0.5, "paper")).toBe(0.8);
    expect(clampPanelOpacity(1.5, "night")).toBe(1);
    expect(clampPanelOpacity(0.85, "paper")).toBe(0.85);
  });

  it("registers all six canonical scenes", () => {
    expect(SCENES).toHaveLength(6);
    expect(getSceneById("fuji-window").name).toBe("Fuji Window");
  });
});
