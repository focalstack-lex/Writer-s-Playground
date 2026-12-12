// =============================================
// backup.ts - Full backup, schema validation, merge/replace restore, reminder
// =============================================
import { db, loadSettings, saveSettings, type LanternDatabase } from "@/lib/db";
import { formatLocalDateStamp } from "@/lib/export";
import { getStorageAdapter } from "@/lib/storage";
import {
  DEFAULT_SETTINGS,
  clampPanelOpacity,
  type BackupPayload,
  type Doc,
  type EditorFont,
  type PageSizePreset,
  type Project,
  type SceneId,
  type Settings,
  type Snapshot,
  type SnapshotReason,
  type ThemeMode,
  type TypingPackId,
  type WritingMode,
} from "@/types/lantern";

const APP_VERSION = "0.1.0";
const SUPPORTED_BACKUP_VERSION = 1;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;
const MIN_ACTIVE_WRITE_DAYS = 3;

const VALID_MODES = new Set<WritingMode>(["fiction", "essay", "poem", "journal", "blog", "screenplay"]);
const VALID_REASONS = new Set<SnapshotReason>(["interval", "before-restore", "before-mode-change", "before-backup-restore", "editor-close"]);
const VALID_SCENES = new Set<SceneId>(["ember-cabin", "rainy-cafe", "night-forest", "lamplight-field", "neon-desk", "fuji-window"]);
const VALID_THEMES = new Set<ThemeMode>(["night", "paper"]);
const VALID_FONTS = new Set<EditorFont>(["literata", "atkinson", "courier"]);
const VALID_PACKS = new Set<TypingPackId>(["mechanical", "soft-laptop", "typewriter", "quill", "pencil"]);
const VALID_PAGE_SIZES = new Set<PageSizePreset>([
  "auto",
  "us-letter",
  "a4",
  "trade-6x9",
  "digest-5.5x8.5",
  "a5",
  "pageless",
]);

export interface BackupSummary {
  docs: number;
  projects: number;
  snapshots: number;
  exportedAt: number;
}

export type BackupValidationResult =
  | { ok: true; payload: BackupPayload; summary: BackupSummary }
  | { ok: false; error: string };

export interface RestoreResult {
  mergedDocs: number;
  keptLocalDocs: number;
  snapshotsSaved: number;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isValidDoc(v: unknown): v is Doc {
  return (
    isObj(v) && typeof v.id === "string" && v.id.length > 0 && typeof v.title === "string" &&
    typeof v.mode === "string" && VALID_MODES.has(v.mode as WritingMode) && isObj(v.contentJSON) &&
    typeof v.plainText === "string" && isNum(v.wordCount) && (v.projectId === null || typeof v.projectId === "string") &&
    isNum(v.order) && isNum(v.revision) && (v.deletedAt === null || isNum(v.deletedAt)) &&
    isNum(v.schemaVersion) && isNum(v.createdAt) && isNum(v.updatedAt)
  );
}

function isValidProject(v: unknown): v is Project {
  return (
    isObj(v) && typeof v.id === "string" && v.id.length > 0 && typeof v.title === "string" &&
    isNum(v.revision) && (v.deletedAt === null || isNum(v.deletedAt)) && isNum(v.createdAt) && isNum(v.updatedAt)
  );
}

function isValidSnapshot(v: unknown): v is Snapshot {
  return (
    isObj(v) && typeof v.id === "string" && v.id.length > 0 && typeof v.docId === "string" && v.docId.length > 0 &&
    isObj(v.contentJSON) && isNum(v.wordCount) && typeof v.reason === "string" &&
    VALID_REASONS.has(v.reason as SnapshotReason) && isNum(v.createdAt)
  );
}

function pickEnum<T extends string>(raw: unknown, allowed: Set<T>, fallback: T): T {
  return typeof raw === "string" && allowed.has(raw as T) ? (raw as T) : fallback;
}

function sanitizeSettings(raw: Record<string, unknown>): Settings {
  const base = structuredClone(DEFAULT_SETTINGS);
  const themeMode = pickEnum(raw.themeMode, VALID_THEMES, base.themeMode);
  const rawBackup = isObj(raw.backup) ? raw.backup : {};
  const rawSound = isObj(raw.sound) ? raw.sound : {};
  const rawSprint = isObj(raw.sprint) ? raw.sprint : {};
  const rawGoals = isObj(raw.goals) ? raw.goals : {};
  const rawStudio = isObj(raw.studio) ? raw.studio : {};

  return {
    sceneId: pickEnum(raw.sceneId, VALID_SCENES, base.sceneId),
    themeMode,
    editorFont: pickEnum(raw.editorFont, VALID_FONTS, base.editorFont),
    fontSize: isNum(raw.fontSize) ? raw.fontSize : base.fontSize,
    measure: isNum(raw.measure) ? raw.measure : base.measure,
    lineHeight: isNum(raw.lineHeight) ? raw.lineHeight : base.lineHeight,
    panelOpacity: clampPanelOpacity(
      isNum(raw.panelOpacity) ? raw.panelOpacity : base.panelOpacity,
      themeMode,
    ),
    livingScene: typeof raw.livingScene === "boolean" ? raw.livingScene : base.livingScene,
    onboardingDismissed:
      typeof raw.onboardingDismissed === "boolean"
        ? raw.onboardingDismissed
        : base.onboardingDismissed,
    backup: {
      lastBackupAt:
        rawBackup.lastBackupAt === null || isNum(rawBackup.lastBackupAt)
          ? rawBackup.lastBackupAt
          : base.backup.lastBackupAt,
      reminderDismissedAt:
        rawBackup.reminderDismissedAt === null || isNum(rawBackup.reminderDismissedAt)
          ? rawBackup.reminderDismissedAt
          : base.backup.reminderDismissedAt,
      activeWriteDays: Array.isArray(rawBackup.activeWriteDays)
        ? rawBackup.activeWriteDays.filter((item): item is string => typeof item === "string")
        : base.backup.activeWriteDays,
    },
    sound: {
      enabled: typeof rawSound.enabled === "boolean" ? rawSound.enabled : base.sound.enabled,
      typingPack: pickEnum(rawSound.typingPack, VALID_PACKS, base.sound.typingPack),
      keyVolume: isNum(rawSound.keyVolume) ? rawSound.keyVolume : base.sound.keyVolume,
      ambienceVolume: isNum(rawSound.ambienceVolume)
        ? rawSound.ambienceVolume
        : base.sound.ambienceVolume,
      masterMuted:
        typeof rawSound.masterMuted === "boolean"
          ? rawSound.masterMuted
          : base.sound.masterMuted,
    },
    sprint: {
      durationMinutes: isNum(rawSprint.durationMinutes)
        ? rawSprint.durationMinutes
        : base.sprint.durationMinutes,
      goalWords:
        rawSprint.goalWords === null || isNum(rawSprint.goalWords)
          ? rawSprint.goalWords
          : base.sprint.goalWords,
    },
    goals: {
      manuscriptTargetWords: isNum(rawGoals.manuscriptTargetWords)
        ? rawGoals.manuscriptTargetWords
        : base.goals.manuscriptTargetWords,
      manuscriptTargetDate:
        typeof rawGoals.manuscriptTargetDate === "string" || rawGoals.manuscriptTargetDate === null
          ? rawGoals.manuscriptTargetDate
          : base.goals.manuscriptTargetDate,
      dailyTargetWords: isNum(rawGoals.dailyTargetWords)
        ? rawGoals.dailyTargetWords
        : base.goals.dailyTargetWords,
    },
    studio: {
      leftSidebarOpen:
        typeof rawStudio.leftSidebarOpen === "boolean"
          ? rawStudio.leftSidebarOpen
          : base.studio.leftSidebarOpen,
      rightSidebarOpen:
        typeof rawStudio.rightSidebarOpen === "boolean"
          ? rawStudio.rightSidebarOpen
          : base.studio.rightSidebarOpen,
      toolbarVisible:
        typeof rawStudio.toolbarVisible === "boolean"
          ? rawStudio.toolbarVisible
          : base.studio.toolbarVisible,
      pageSize: pickEnum(rawStudio.pageSize, VALID_PAGE_SIZES, base.studio.pageSize),
    },
  };
}

export async function createBackupPayload(options?: {
  includeSnapshots?: boolean;
  database?: LanternDatabase;
}): Promise<BackupPayload> {
  const includeSnapshots = options?.includeSnapshots ?? true;
  const database = options?.database ?? db;
  const [docs, projects, snapshots, settings] = await Promise.all([
    database.docs.toArray(),
    database.projects.toArray(),
    includeSnapshots ? database.snapshots.toArray() : Promise.resolve<Snapshot[]>([]),
    loadSettings(database),
  ]);

  return {
    format: "lantern-backup",
    version: SUPPORTED_BACKUP_VERSION,
    exportedAt: Date.now(),
    appVersion: APP_VERSION,
    docs,
    projects,
    snapshots,
    settings,
  };
}

export async function downloadFullBackup(
  includeSnapshots = true,
  database: LanternDatabase = db,
): Promise<BackupPayload> {
  const payload = await createBackupPayload({ includeSnapshots, database });
  const filename = `lantern-backup-${formatLocalDateStamp(new Date(payload.exportedAt))}.lantern`;

  await getStorageAdapter().downloadFile({
    filename,
    mimeType: "application/json;charset=utf-8",
    content: JSON.stringify(payload, null, 2),
  });

  const currentSettings = await loadSettings(database);
  await saveSettings(
    { ...currentSettings, backup: { ...currentSettings.backup, lastBackupAt: payload.exportedAt } },
    database,
  );
  return payload;
}

export function validateBackupText(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    console.warn("Backup JSON parse failed:", error);
    return { ok: false, error: "This file is not valid JSON and cannot be restored." };
  }

  if (!isObj(parsed)) {
    return { ok: false, error: "This file does not contain a Lantern backup object." };
  }
  if (parsed.format !== "lantern-backup") {
    return { ok: false, error: 'Unrecognized backup format. Expected a "lantern-backup" file.' };
  }
  if (!isNum(parsed.version) || !Number.isInteger(parsed.version) || parsed.version < 1) {
    return { ok: false, error: "This backup file is missing a valid schema version." };
  }
  if (parsed.version > SUPPORTED_BACKUP_VERSION) {
    return {
      ok: false,
      error: `This backup uses version ${parsed.version}, which is newer than this version of Lantern supports.`,
    };
  }
  if (
    !isNum(parsed.exportedAt) ||
    typeof parsed.appVersion !== "string" ||
    !Array.isArray(parsed.docs) ||
    !Array.isArray(parsed.projects) ||
    !Array.isArray(parsed.snapshots) ||
    !isObj(parsed.settings)
  ) {
    return { ok: false, error: "This backup file is missing required backup fields." };
  }
  if (!parsed.docs.every(isValidDoc)) {
    return { ok: false, error: "One or more documents in this backup file are malformed." };
  }
  if (!parsed.projects.every(isValidProject)) {
    return { ok: false, error: "One or more projects in this backup file are malformed." };
  }
  if (!parsed.snapshots.every(isValidSnapshot)) {
    return { ok: false, error: "One or more snapshots in this backup file are malformed." };
  }

  const payload: BackupPayload = {
    format: "lantern-backup",
    version: 1,
    exportedAt: parsed.exportedAt,
    appVersion: parsed.appVersion,
    docs: parsed.docs as Doc[],
    projects: parsed.projects as Project[],
    snapshots: parsed.snapshots as Snapshot[],
    settings: sanitizeSettings(parsed.settings),
  };

  return {
    ok: true,
    payload,
    summary: {
      docs: payload.docs.length,
      projects: payload.projects.length,
      snapshots: payload.snapshots.length,
      exportedAt: payload.exportedAt,
    },
  };
}

function docsDiffer(a: Doc, b: Doc): boolean {
  return (
    a.title !== b.title ||
    a.mode !== b.mode ||
    a.plainText !== b.plainText ||
    a.wordCount !== b.wordCount ||
    a.deletedAt !== b.deletedAt ||
    JSON.stringify(a.contentJSON) !== JSON.stringify(b.contentJSON)
  );
}

export async function restoreBackup(
  payload: BackupPayload,
  mode: "merge" | "replace",
  database: LanternDatabase = db,
): Promise<RestoreResult> {
  if (mode === "replace") {
    await database.transaction(
      "rw",
      database.docs,
      database.projects,
      database.snapshots,
      database.settings,
      async () => {
        await Promise.all([
          database.docs.clear(),
          database.projects.clear(),
          database.snapshots.clear(),
          database.settings.clear(),
        ]);
        if (payload.docs.length > 0) await database.docs.bulkPut(structuredClone(payload.docs));
        if (payload.projects.length > 0) await database.projects.bulkPut(structuredClone(payload.projects));
        if (payload.snapshots.length > 0) await database.snapshots.bulkPut(structuredClone(payload.snapshots));
        await saveSettings(structuredClone(payload.settings), database);
      },
    );
    return { mergedDocs: payload.docs.length, keptLocalDocs: 0, snapshotsSaved: 0 };
  }

  let mergedDocs = 0;
  let keptLocalDocs = 0;
  let snapshotsSaved = 0;

  await database.transaction(
    "rw",
    database.docs,
    database.projects,
    database.snapshots,
    database.settings,
    async () => {
      const [localDocs, localProjects, localSnapshots, existingSettingsRow] = await Promise.all([
        database.docs.toArray(),
        database.projects.toArray(),
        database.snapshots.toArray(),
        database.settings.get("settings"),
      ]);
      const localDocMap = new Map(localDocs.map((item) => [item.id, item]));
      const localProjectMap = new Map(localProjects.map((item) => [item.id, item]));
      const existingSnapIds = new Set(localSnapshots.map((item) => item.id));
      const backupDocIds = new Set<string>();
      const now = Date.now();

      for (const incoming of payload.docs) {
        backupDocIds.add(incoming.id);
        const local = localDocMap.get(incoming.id);
        if (!local) {
          await database.docs.put(structuredClone(incoming));
          mergedDocs += 1;
          continue;
        }
        const changed = docsDiffer(local, incoming);
        const loser = incoming.updatedAt > local.updatedAt ? local : incoming;
        if (changed) {
          await database.snapshots.put({
            id: crypto.randomUUID(),
            docId: local.id,
            contentJSON: structuredClone(loser.contentJSON),
            wordCount: loser.wordCount,
            reason: "before-backup-restore",
            createdAt: now,
          });
          snapshotsSaved += 1;
        }
        if (incoming.updatedAt > local.updatedAt) {
          await database.docs.put(structuredClone(incoming));
          mergedDocs += 1;
        } else {
          keptLocalDocs += 1;
        }
      }

      for (const local of localDocs) {
        if (!backupDocIds.has(local.id)) keptLocalDocs += 1;
      }
      for (const incomingProject of payload.projects) {
        const localProject = localProjectMap.get(incomingProject.id);
        if (!localProject || incomingProject.updatedAt > localProject.updatedAt) {
          await database.projects.put(structuredClone(incomingProject));
        }
      }
      const newSnaps = payload.snapshots.filter((s) => !existingSnapIds.has(s.id));
      if (newSnaps.length > 0) await database.snapshots.bulkPut(structuredClone(newSnaps));
      if (!existingSettingsRow) await saveSettings(structuredClone(payload.settings), database);
    },
  );

  return { mergedDocs, keptLocalDocs, snapshotsSaved };
}

function parseDateKeyToUtcMs(dayKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return null;
  const year = Number.parseInt(match[1] ?? "", 10);
  const month = Number.parseInt(match[2] ?? "", 10);
  const day = Number.parseInt(match[3] ?? "", 10);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? Date.UTC(year, month - 1, day) : null;
}

export function shouldShowBackupReminder(settings: Settings, now: number = Date.now()): boolean {
  const { lastBackupAt, reminderDismissedAt, activeWriteDays } = settings.backup;
  if (reminderDismissedAt !== null && now - reminderDismissedAt < SEVEN_DAYS_MS) return false;

  const validDays = Array.from(
    new Set(activeWriteDays.filter((day) => parseDateKeyToUtcMs(day) !== null)),
  ).sort();
  if (validDays.length < MIN_ACTIVE_WRITE_DAYS) return false;

  if (lastBackupAt !== null) {
    if (now - lastBackupAt < SEVEN_DAYS_MS) return false;
    const backupKey = new Date(lastBackupAt).toISOString().slice(0, 10);
    return validDays.filter((day) => day > backupKey).length >= MIN_ACTIVE_WRITE_DAYS;
  }

  const firstDayMs = validDays[0] ? parseDateKeyToUtcMs(validDays[0]) : null;
  return firstDayMs !== null && now - firstDayMs >= SEVEN_DAYS_MS;
}
