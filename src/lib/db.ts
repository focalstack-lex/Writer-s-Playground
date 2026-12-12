// =============================================
// db.ts - Dexie IndexedDB schema and persistence helpers
// =============================================
import Dexie, { type EntityTable } from "dexie";
import {
  DEFAULT_SETTINGS,
  type DailyLog,
  type Doc,
  type Project,
  type Settings,
  type SettingsRow,
  type Snapshot,
} from "@/types/lantern";

export class LanternDatabase extends Dexie {
  docs!: EntityTable<Doc, "id">;
  projects!: EntityTable<Project, "id">;
  snapshots!: EntityTable<Snapshot, "id">;
  settings!: EntityTable<SettingsRow, "key">;
  dailyLogs!: EntityTable<DailyLog, "dateKey">;

  constructor(name = "lantern-db") {
    super(name);
    this.version(1).stores({
      docs: "id, updatedAt, mode, projectId, deletedAt, [projectId+order]",
      projects: "id, updatedAt, deletedAt",
      snapshots: "id, docId, createdAt, [docId+createdAt]",
      settings: "key",
    });
    this.version(2).stores({
      docs: "id, updatedAt, mode, projectId, deletedAt, [projectId+order]",
      projects: "id, updatedAt, deletedAt",
      snapshots: "id, docId, createdAt, [docId+createdAt]",
      settings: "key",
      dailyLogs: "dateKey, updatedAt",
    });
  }
}

export const db = new LanternDatabase();

export async function loadSettings(database: LanternDatabase = db): Promise<Settings> {
  const row = await database.settings.get("settings");
  if (!row) {
    return structuredClone(DEFAULT_SETTINGS);
  }
  return {
    ...structuredClone(DEFAULT_SETTINGS),
    ...row.value,
    backup: {
      ...DEFAULT_SETTINGS.backup,
      ...row.value.backup,
    },
    sound: {
      ...DEFAULT_SETTINGS.sound,
      ...row.value.sound,
    },
    sprint: {
      ...DEFAULT_SETTINGS.sprint,
      ...row.value.sprint,
    },
    goals: {
      ...DEFAULT_SETTINGS.goals,
      ...row.value.goals,
    },
    studio: {
      ...DEFAULT_SETTINGS.studio,
      ...row.value.studio,
    },
  };
}

export async function saveSettings(
  settings: Settings,
  database: LanternDatabase = db,
): Promise<void> {
  await database.settings.put({ key: "settings", value: settings });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return false;
  }
  try {
    const alreadyPersisted = await navigator.storage.persisted();
    if (alreadyPersisted) return true;
    return await navigator.storage.persist();
  } catch (error) {
    console.warn("Persistent storage request was declined or unavailable:", error);
    return false;
  }
}
