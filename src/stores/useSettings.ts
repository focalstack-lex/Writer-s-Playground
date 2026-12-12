// =============================================
// useSettings.ts - Persistent Lantern settings Zustand store and DOM sync
// =============================================
import { create } from "zustand";
import { loadSettings, saveSettings } from "@/lib/db";
import {
  DEFAULT_SETTINGS,
  clampPanelOpacity,
  type EditorFont,
  type SceneId,
  type Settings,
  type ThemeMode,
} from "@/types/lantern";

const FONT_SIZE_MIN = 14;
const FONT_SIZE_MAX = 24;
const MEASURE_MIN = 50;
const MEASURE_MAX = 90;
const LINE_HEIGHT_MIN = 1.4;
const LINE_HEIGHT_MAX = 2.0;
const SPRINT_MINUTES_MIN = 1;
const SPRINT_MINUTES_MAX = 180;

const EDITOR_FONT_VARS: Record<EditorFont, string> = {
  literata: "var(--font-editor-literata)",
  atkinson: "var(--font-editor-atkinson)",
  courier: "var(--font-editor-courier)",
};

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampFontSize(value: number): number {
  return Math.round(clampNumber(value, FONT_SIZE_MIN, FONT_SIZE_MAX, DEFAULT_SETTINGS.fontSize));
}

function clampMeasure(value: number): number {
  return Math.round(clampNumber(value, MEASURE_MIN, MEASURE_MAX, DEFAULT_SETTINGS.measure));
}

function clampLineHeight(value: number): number {
  const clamped = clampNumber(
    value,
    LINE_HEIGHT_MIN,
    LINE_HEIGHT_MAX,
    DEFAULT_SETTINGS.lineHeight,
  );
  return Math.round(clamped * 100) / 100;
}

function clampVolume(value: number, fallback: number): number {
  const clamped = clampNumber(value, 0, 1, fallback);
  return Math.round(clamped * 100) / 100;
}

function clampSprintDuration(value: number): number {
  return Math.round(
    clampNumber(
      value,
      SPRINT_MINUTES_MIN,
      SPRINT_MINUTES_MAX,
      DEFAULT_SETTINGS.sprint.durationMinutes,
    ),
  );
}

function normalizeGoalWords(value: number | null): number | null {
  if (value === null) return null;
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

function normalizeDateIso(dateIso?: string): string {
  const candidate = (dateIso ?? new Date().toISOString()).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    return candidate;
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeSettings(input: Settings): Settings {
  const themeMode: ThemeMode = input.themeMode === "paper" ? "paper" : "night";
  const editorFont: EditorFont =
    input.editorFont in EDITOR_FONT_VARS ? input.editorFont : DEFAULT_SETTINGS.editorFont;

  const uniqueDays = Array.from(
    new Set(
      (input.backup?.activeWriteDays ?? []).filter(
        (day): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day),
      ),
    ),
  );

  return {
    sceneId: input.sceneId ?? DEFAULT_SETTINGS.sceneId,
    themeMode,
    editorFont,
    fontSize: clampFontSize(input.fontSize),
    measure: clampMeasure(input.measure),
    lineHeight: clampLineHeight(input.lineHeight),
    panelOpacity: clampPanelOpacity(input.panelOpacity, themeMode),
    livingScene: Boolean(input.livingScene),
    onboardingDismissed: Boolean(input.onboardingDismissed),
    backup: {
      lastBackupAt: input.backup?.lastBackupAt ?? null,
      reminderDismissedAt: input.backup?.reminderDismissedAt ?? null,
      activeWriteDays: uniqueDays,
    },
    sound: {
      enabled: Boolean(input.sound?.enabled ?? DEFAULT_SETTINGS.sound.enabled),
      typingPack: input.sound?.typingPack ?? DEFAULT_SETTINGS.sound.typingPack,
      keyVolume: clampVolume(
        input.sound?.keyVolume ?? DEFAULT_SETTINGS.sound.keyVolume,
        DEFAULT_SETTINGS.sound.keyVolume,
      ),
      ambienceVolume: clampVolume(
        input.sound?.ambienceVolume ?? DEFAULT_SETTINGS.sound.ambienceVolume,
        DEFAULT_SETTINGS.sound.ambienceVolume,
      ),
      masterMuted: Boolean(input.sound?.masterMuted ?? DEFAULT_SETTINGS.sound.masterMuted),
    },
    sprint: {
      durationMinutes: clampSprintDuration(
        input.sprint?.durationMinutes ?? DEFAULT_SETTINGS.sprint.durationMinutes,
      ),
      goalWords: normalizeGoalWords(input.sprint?.goalWords ?? null),
    },
    goals: {
      manuscriptTargetWords: Math.max(
        100,
        Math.round(input.goals?.manuscriptTargetWords ?? DEFAULT_SETTINGS.goals.manuscriptTargetWords),
      ),
      manuscriptTargetDate: input.goals?.manuscriptTargetDate ?? DEFAULT_SETTINGS.goals.manuscriptTargetDate,
      dailyTargetWords: Math.max(
        50,
        Math.round(input.goals?.dailyTargetWords ?? DEFAULT_SETTINGS.goals.dailyTargetWords),
      ),
    },
    studio: {
      leftSidebarOpen:
        input.studio?.leftSidebarOpen ?? DEFAULT_SETTINGS.studio.leftSidebarOpen,
      rightSidebarOpen:
        input.studio?.rightSidebarOpen ?? DEFAULT_SETTINGS.studio.rightSidebarOpen,
      toolbarVisible:
        input.studio?.toolbarVisible ?? DEFAULT_SETTINGS.studio.toolbarVisible,
      pageSize: input.studio?.pageSize ?? DEFAULT_SETTINGS.studio.pageSize,
    },
  };
}

export function applySettingsToDocument(settings: Settings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const fontSize = clampFontSize(settings.fontSize);
  const measure = clampMeasure(settings.measure);
  const lineHeight = clampLineHeight(settings.lineHeight);
  const panelOpacity = clampPanelOpacity(settings.panelOpacity, settings.themeMode);
  const fontVar = EDITOR_FONT_VARS[settings.editorFont] ?? EDITOR_FONT_VARS.literata;

  root.dataset.theme = settings.themeMode;
  root.dataset.scene = settings.sceneId;
  root.style.setProperty("--editor-font", fontVar);
  root.style.setProperty("--editor-size", `${fontSize}px`);
  root.style.setProperty("--editor-measure", `${measure}ch`);
  root.style.setProperty("--editor-line-height", String(lineHeight));
  root.style.setProperty("--panel-opacity", String(panelOpacity));
}

async function persistSettings(next: Settings): Promise<void> {
  try {
    await saveSettings(next);
  } catch (error) {
    console.error("Failed to save Lantern settings:", error);
  }
}

export interface SettingsStoreState {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  setThemeMode: (themeMode: ThemeMode) => Promise<void>;
  setSceneId: (sceneId: SceneId) => Promise<void>;
  updateSound: (patch: Partial<Settings["sound"]>) => Promise<void>;
  updateSprint: (patch: Partial<Settings["sprint"]>) => Promise<void>;
  updateGoals: (patch: Partial<Settings["goals"]>) => Promise<void>;
  updateStudio: (patch: Partial<Settings["studio"]>) => Promise<void>;
  recordWriteDay: (dateIso?: string) => Promise<void>;
  markBackupCompleted: (timestamp?: number) => Promise<void>;
  dismissBackupReminder: (timestamp?: number) => Promise<void>;
  dismissOnboarding: () => Promise<void>;
  replaceSettings: (next: Settings) => Promise<void>;
}

export const useSettings = create<SettingsStoreState>((set, get) => {
  const commit = async (nextRaw: Settings, markLoaded = false): Promise<void> => {
    const next = normalizeSettings(nextRaw);
    applySettingsToDocument(next);
    set(markLoaded ? { settings: next, loaded: true } : { settings: next });
    await persistSettings(next);
  };

  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    loaded: false,

    load: async () => {
      try {
        const stored = await loadSettings();
        const normalized = normalizeSettings(stored);
        applySettingsToDocument(normalized);
        set({ settings: normalized, loaded: true });
      } catch (error) {
        console.error("Failed to load Lantern settings, using defaults:", error);
        const fallback = normalizeSettings(structuredClone(DEFAULT_SETTINGS));
        applySettingsToDocument(fallback);
        set({ settings: fallback, loaded: true });
      }
    },

    updateSettings: async (patch) => {
      const current = get().settings;
      const merged: Settings = {
        ...current,
        ...patch,
        backup: patch.backup ? { ...current.backup, ...patch.backup } : current.backup,
        sound: patch.sound ? { ...current.sound, ...patch.sound } : current.sound,
        sprint: patch.sprint ? { ...current.sprint, ...patch.sprint } : current.sprint,
        goals: patch.goals ? { ...current.goals, ...patch.goals } : current.goals,
        studio: patch.studio ? { ...current.studio, ...patch.studio } : current.studio,
      };
      await commit(merged);
    },

    updateGoals: async (patch) => {
      const current = get().settings;
      await commit({ ...current, goals: { ...current.goals, ...patch } });
    },

    updateStudio: async (patch) => {
      const current = get().settings;
      await commit({ ...current, studio: { ...current.studio, ...patch } });
    },

    setThemeMode: async (themeMode) => {
      const current = get().settings;
      const clampedOpacity = clampPanelOpacity(current.panelOpacity, themeMode);
      await commit({
        ...current,
        themeMode,
        panelOpacity: clampedOpacity,
      });
    },

    setSceneId: async (sceneId) => {
      const current = get().settings;
      await commit({
        ...current,
        sceneId,
      });
    },

    updateSound: async (patch) => {
      const current = get().settings;
      await commit({
        ...current,
        sound: {
          ...current.sound,
          ...patch,
        },
      });
    },

    updateSprint: async (patch) => {
      const current = get().settings;
      await commit({
        ...current,
        sprint: {
          ...current.sprint,
          ...patch,
        },
      });
    },

    recordWriteDay: async (dateIso) => {
      const current = get().settings;
      const day = normalizeDateIso(dateIso);
      if (current.backup.activeWriteDays.includes(day)) {
        return;
      }
      await commit({
        ...current,
        backup: {
          ...current.backup,
          activeWriteDays: [...current.backup.activeWriteDays, day],
        },
      });
    },

    markBackupCompleted: async (timestamp) => {
      const current = get().settings;
      const now = timestamp ?? Date.now();
      await commit({
        ...current,
        backup: {
          ...current.backup,
          lastBackupAt: now,
          reminderDismissedAt: null,
          activeWriteDays: [],
        },
      });
    },

    dismissBackupReminder: async (timestamp) => {
      const current = get().settings;
      const now = timestamp ?? Date.now();
      await commit({
        ...current,
        backup: {
          ...current.backup,
          reminderDismissedAt: now,
        },
      });
    },

    dismissOnboarding: async () => {
      const current = get().settings;
      await commit({
        ...current,
        onboardingDismissed: true,
      });
    },

    replaceSettings: async (next) => {
      const defaults = structuredClone(DEFAULT_SETTINGS);
      const merged: Settings = {
        ...defaults,
        ...next,
        backup: {
          ...defaults.backup,
          ...next.backup,
        },
        sound: {
          ...defaults.sound,
          ...next.sound,
        },
        sprint: {
          ...defaults.sprint,
          ...next.sprint,
        },
      };
      await commit(merged, true);
    },
  };
});
