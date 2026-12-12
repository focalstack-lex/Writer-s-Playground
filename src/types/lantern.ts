// =============================================
// lantern.ts - Frozen shared domain types and defaults
// =============================================
import type { JSONContent } from "@tiptap/react";

export type WritingMode =
  | "fiction"
  | "essay"
  | "poem"
  | "journal"
  | "blog"
  | "screenplay";

export type SceneId =
  | "ember-cabin"
  | "rainy-cafe"
  | "night-forest"
  | "lamplight-field"
  | "neon-desk"
  | "fuji-window";

export type ThemeMode = "night" | "paper";

export type EditorFont = "literata" | "atkinson" | "courier";

export type TypingPackId =
  | "mechanical"
  | "soft-laptop"
  | "typewriter"
  | "quill"
  | "pencil";

export type SnapshotReason =
  | "interval"
  | "before-restore"
  | "before-mode-change"
  | "before-backup-restore"
  | "editor-close";

export type BinderSection = "front" | "body" | "back";

export type SessionMood = "calm" | "focused" | "inspired";

export type PageSizePreset =
  | "auto"
  | "us-letter"
  | "a4"
  | "trade-6x9"
  | "digest-5.5x8.5"
  | "a5"
  | "pageless";

export interface DailyLog {
  dateKey: string;
  wordsAdded: number;
  wordsRemoved: number;
  netWords: number;
  note: string;
  mood: SessionMood | null;
  updatedAt: number;
}

export interface Doc {
  id: string;
  title: string;
  mode: WritingMode;
  contentJSON: JSONContent;
  plainText: string;
  wordCount: number;
  projectId: string | null;
  section?: BinderSection;
  order: number;
  revision: number;
  deletedAt: number | null;
  schemaVersion: number;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  title: string;
  revision: number;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Snapshot {
  id: string;
  docId: string;
  contentJSON: JSONContent;
  wordCount: number;
  reason: SnapshotReason;
  createdAt: number;
}

export interface Settings {
  sceneId: SceneId;
  themeMode: ThemeMode;
  editorFont: EditorFont;
  fontSize: number;
  measure: number;
  lineHeight: number;
  panelOpacity: number;
  livingScene: boolean;
  onboardingDismissed: boolean;
  backup: {
    lastBackupAt: number | null;
    reminderDismissedAt: number | null;
    activeWriteDays: string[];
  };
  sound: {
    enabled: boolean;
    typingPack: TypingPackId;
    keyVolume: number;
    ambienceVolume: number;
    masterMuted: boolean;
  };
  sprint: {
    durationMinutes: number;
    goalWords: number | null;
  };
  goals: {
    manuscriptTargetWords: number;
    manuscriptTargetDate: string | null;
    dailyTargetWords: number;
  };
  studio: {
    leftSidebarOpen: boolean;
    rightSidebarOpen: boolean;
    toolbarVisible: boolean;
    pageSize: PageSizePreset;
  };
}

export interface SettingsRow {
  key: "settings";
  value: Settings;
}

export interface BackupPayload {
  format: "lantern-backup";
  version: 1;
  exportedAt: number;
  appVersion: string;
  docs: Doc[];
  projects: Project[];
  snapshots: Snapshot[];
  settings: Settings;
}

export interface SceneMetadata {
  id: SceneId;
  name: string;
  moodLine: string;
  ambienceLabel: string;
  baseSrc: string;
  thumbSrc: string;
  emissiveSrc?: string;
}

export const CURRENT_SCHEMA_VERSION = 1;

export const PANEL_OPACITY_FLOORS: Record<ThemeMode, number> = {
  night: 0.65,
  paper: 0.8,
};

export const DEFAULT_SETTINGS: Settings = {
  sceneId: "ember-cabin",
  themeMode: "night",
  editorFont: "literata",
  fontSize: 18,
  measure: 68,
  lineHeight: 1.7,
  panelOpacity: 0.76,
  livingScene: true,
  onboardingDismissed: false,
  backup: {
    lastBackupAt: null,
    reminderDismissedAt: null,
    activeWriteDays: [],
  },
  sound: {
    enabled: false,
    typingPack: "mechanical",
    keyVolume: 0.65,
    ambienceVolume: 0.45,
    masterMuted: true,
  },
  sprint: {
    durationMinutes: 25,
    goalWords: null,
  },
  goals: {
    manuscriptTargetWords: 50000,
    manuscriptTargetDate: null,
    dailyTargetWords: 1000,
  },
  studio: {
    leftSidebarOpen: true,
    rightSidebarOpen: true,
    toolbarVisible: false,
    pageSize: "auto",
  },
};

export function clampPanelOpacity(value: number, theme: ThemeMode): number {
  const min = PANEL_OPACITY_FLOORS[theme];
  return Math.min(1, Math.max(min, Number.isFinite(value) ? value : min));
}
