// =============================================
// useGoals.ts - Daily writing logs, session check-ins, and goal helpers
// =============================================
import { create } from "zustand";
import { db, type LanternDatabase } from "@/lib/db";
import type { DailyLog, SessionMood } from "@/types/lantern";

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface FiveDayWindowItem {
  dateKey: string;
  label: string;
  netWords: number;
  wordsAdded: number;
  progress: number;
  mood: SessionMood | null;
  isSelected: boolean;
}

export interface GoalsStoreState {
  logsByDate: Record<string, DailyLog>;
  selectedDateKey: string;
  loaded: boolean;
  loadLogs: (database?: LanternDatabase) => Promise<void>;
  recordWordDelta: (
    delta: number,
    dateKey?: string,
    database?: LanternDatabase,
  ) => Promise<void>;
  saveCheckIn: (
    dateKey: string,
    note: string,
    mood: SessionMood | null,
    database?: LanternDatabase,
  ) => Promise<void>;
  selectDate: (dateKey: string) => void;
  jumpToToday: () => void;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const year = safeDate.getFullYear();
  const month = String(safeDate.getMonth() + 1).padStart(2, "0");
  const day = String(safeDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

function normalizeDateKey(dateKey?: string): string {
  if (typeof dateKey === "string" && parseLocalDateKey(dateKey) !== null) {
    return dateKey;
  }
  return toLocalDateKey();
}

export function shiftDateKey(dateKey: string, offsetDays: number): string {
  const parsed = parseLocalDateKey(dateKey) ?? new Date();
  const safeOffset = Number.isFinite(offsetDays) ? Math.trunc(offsetDays) : 0;
  const shifted = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + safeOffset,
  );
  return toLocalDateKey(shifted);
}

export function formatShortDateLabel(dateKey: string): string {
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${SHORT_MONTHS[parsed.getMonth()]} ${parsed.getDate()}`;
}

export function createEmptyDailyLog(dateKey: string): DailyLog {
  return {
    dateKey,
    wordsAdded: 0,
    wordsRemoved: 0,
    netWords: 0,
    note: "",
    mood: null,
    updatedAt: 0,
  };
}

function normalizeMood(mood: SessionMood | null): SessionMood | null {
  if (mood === "calm" || mood === "focused" || mood === "inspired") {
    return mood;
  }
  return null;
}

export function computeGoalPercent(current: number, target: number): number {
  if (
    !Number.isFinite(current) ||
    !Number.isFinite(target) ||
    target <= 0 ||
    current <= 0
  ) {
    return 0;
  }
  const raw = Math.round((current / target) * 100);
  return Math.min(100, Math.max(0, raw));
}

export function getFiveDayWindow(
  logsByDate: Record<string, DailyLog>,
  centerDateKey: string,
  dailyTargetWords: number,
): FiveDayWindowItem[] {
  const anchorKey = normalizeDateKey(centerDateKey);
  const validTarget =
    Number.isFinite(dailyTargetWords) && dailyTargetWords > 0
      ? dailyTargetWords
      : 0;

  const items: FiveDayWindowItem[] = [];
  for (let offset = -4; offset <= 0; offset += 1) {
    const key = shiftDateKey(anchorKey, offset);
    const log = logsByDate[key];
    const netWords = log?.netWords ?? 0;
    const wordsAdded = log?.wordsAdded ?? 0;
    const progress =
      validTarget > 0
        ? Math.min(1, Math.max(0, netWords / validTarget))
        : 0;

    items.push({
      dateKey: key,
      label: formatShortDateLabel(key),
      netWords,
      wordsAdded,
      progress,
      mood: log?.mood ?? null,
      isSelected: key === anchorKey,
    });
  }

  return items;
}

async function readExistingLogFromDb(
  dateKey: string,
  database: LanternDatabase,
): Promise<DailyLog | undefined> {
  try {
    return await database.dailyLogs.get(dateKey);
  } catch (error) {
    console.error("Failed to read Lantern daily log:", error);
    return undefined;
  }
}

async function persistDailyLog(
  log: DailyLog,
  database: LanternDatabase,
): Promise<void> {
  try {
    await database.dailyLogs.put(log);
  } catch (error) {
    console.error("Failed to persist Lantern daily log:", error);
  }
}

export const useGoals = create<GoalsStoreState>((set, get) => ({
  logsByDate: {},
  selectedDateKey: toLocalDateKey(),
  loaded: false,

  loadLogs: async (database = db) => {
    try {
      const rows = await database.dailyLogs.toArray();
      const logsByDate: Record<string, DailyLog> = {};
      for (const row of rows) {
        if (parseLocalDateKey(row.dateKey) !== null) {
          logsByDate[row.dateKey] = row;
        }
      }
      set({ logsByDate, loaded: true });
    } catch (error) {
      console.error("Failed to load Lantern daily logs:", error);
      set({ loaded: true });
    }
  },

  recordWordDelta: async (delta, dateKey, database = db) => {
    if (!Number.isFinite(delta)) return;
    const roundedDelta = Math.round(delta);
    if (roundedDelta === 0) return;

    const key = normalizeDateKey(dateKey);
    const dbRow =
      !get().logsByDate[key] && !get().loaded
        ? await readExistingLogFromDb(key, database)
        : undefined;

    const existing = get().logsByDate[key] ?? dbRow ?? createEmptyDailyLog(key);
    const wordsAdded =
      existing.wordsAdded + (roundedDelta > 0 ? roundedDelta : 0);
    const wordsRemoved =
      existing.wordsRemoved + (roundedDelta < 0 ? Math.abs(roundedDelta) : 0);
    const netWords = wordsAdded - wordsRemoved;

    const nextLog: DailyLog = {
      ...existing,
      dateKey: key,
      wordsAdded,
      wordsRemoved,
      netWords,
      updatedAt: Date.now(),
    };

    set((state) => ({
      logsByDate: {
        ...state.logsByDate,
        [key]: nextLog,
      },
    }));

    await persistDailyLog(nextLog, database);
  },

  saveCheckIn: async (dateKey, note, mood, database = db) => {
    const key = normalizeDateKey(dateKey);
    const dbRow =
      !get().logsByDate[key] && !get().loaded
        ? await readExistingLogFromDb(key, database)
        : undefined;

    const existing = get().logsByDate[key] ?? dbRow ?? createEmptyDailyLog(key);
    const nextLog: DailyLog = {
      ...existing,
      dateKey: key,
      note: typeof note === "string" ? note : "",
      mood: normalizeMood(mood),
      updatedAt: Date.now(),
    };

    set((state) => ({
      logsByDate: {
        ...state.logsByDate,
        [key]: nextLog,
      },
    }));

    await persistDailyLog(nextLog, database);
  },

  selectDate: (dateKey) => {
    if (parseLocalDateKey(dateKey) === null) return;
    set({ selectedDateKey: dateKey });
  },

  jumpToToday: () => {
    set({ selectedDateKey: toLocalDateKey() });
  },
}));
