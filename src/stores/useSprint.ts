// =============================================
// useSprint.ts - Zustand sprint timer and word-goal store
// =============================================
import { create } from "zustand";
import {
  computeSprintVisualProgress,
  type SprintStatus,
} from "@/lib/momentum";

export const SPRINT_MINUTES_MIN = 1;
export const SPRINT_MINUTES_MAX = 180;
export const DEFAULT_SPRINT_MINUTES = 25;

function clampDurationMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SPRINT_MINUTES;
  return Math.min(SPRINT_MINUTES_MAX, Math.max(SPRINT_MINUTES_MIN, Math.round(value)));
}

function normalizeGoalWords(value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.round(value);
}

function normalizeWordCount(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function resolveNow(now?: number): number {
  return typeof now === "number" && Number.isFinite(now) ? now : Date.now();
}

export interface SprintStoreState {
  status: SprintStatus;
  durationMinutes: number;
  goalWords: number | null;
  elapsedMs: number;
  startWordCount: number;
  currentWordCount: number;
  completedAt: number | null;
  lastTickAt: number | null;
  visualProgress: number;
  configure: (durationMinutes: number, goalWords: number | null) => void;
  start: (currentWordCount: number, now?: number) => void;
  pause: (now?: number) => void;
  resume: (now?: number) => void;
  reset: () => void;
  updateWordCount: (words: number) => void;
  tick: (now?: number, onComplete?: () => void) => void;
}

export const useSprint = create<SprintStoreState>((set, get) => ({
  status: "idle",
  durationMinutes: DEFAULT_SPRINT_MINUTES,
  goalWords: null,
  elapsedMs: 0,
  startWordCount: 0,
  currentWordCount: 0,
  completedAt: null,
  lastTickAt: null,
  visualProgress: 0,

  configure: (durationMinutes, goalWords) => {
    const nextDuration = clampDurationMinutes(durationMinutes);
    const nextGoal = normalizeGoalWords(goalWords);
    const state = get();
    const durationMs = nextDuration * 60_000;
    const clampedElapsed = Math.min(state.elapsedMs, durationMs);
    const wordsAdded = Math.max(0, state.currentWordCount - state.startWordCount);
    const now = Date.now();

    set({
      durationMinutes: nextDuration,
      goalWords: nextGoal,
      elapsedMs: clampedElapsed,
      visualProgress: computeSprintVisualProgress({
        status: state.status,
        elapsedMs: clampedElapsed,
        durationMs,
        wordsAdded,
        goalWords: nextGoal,
        completedAt: state.completedAt,
        now,
      }),
    });
  },

  start: (currentWordCount, now) => {
    const safeWords = normalizeWordCount(currentWordCount);
    const timestamp = resolveNow(now);

    set({
      status: "running",
      elapsedMs: 0,
      startWordCount: safeWords,
      currentWordCount: safeWords,
      completedAt: null,
      lastTickAt: timestamp,
      visualProgress: 0,
    });
  },

  pause: (now) => {
    const state = get();
    if (state.status !== "running") return;

    const timestamp = resolveNow(now);
    const durationMs = state.durationMinutes * 60_000;
    const prevTick = state.lastTickAt ?? timestamp;
    const delta = Math.max(0, timestamp - prevTick);
    const nextElapsed = Math.min(durationMs, state.elapsedMs + delta);
    const wordsAdded = Math.max(0, state.currentWordCount - state.startWordCount);

    set({
      status: "paused",
      elapsedMs: nextElapsed,
      lastTickAt: null,
      visualProgress: computeSprintVisualProgress({
        status: "paused",
        elapsedMs: nextElapsed,
        durationMs,
        wordsAdded,
        goalWords: state.goalWords,
        completedAt: null,
        now: timestamp,
      }),
    });
  },

  resume: (now) => {
    const state = get();
    if (state.status !== "paused") return;

    set({
      status: "running",
      lastTickAt: resolveNow(now),
    });
  },

  reset: () => {
    const state = get();
    set({
      status: "idle",
      elapsedMs: 0,
      startWordCount: state.currentWordCount,
      completedAt: null,
      lastTickAt: null,
      visualProgress: 0,
    });
  },

  updateWordCount: (words) => {
    const safeWords = normalizeWordCount(words);
    const state = get();
    if (safeWords === state.currentWordCount) return;

    const durationMs = state.durationMinutes * 60_000;
    const wordsAdded = Math.max(0, safeWords - state.startWordCount);

    set({
      currentWordCount: safeWords,
      visualProgress: computeSprintVisualProgress({
        status: state.status,
        elapsedMs: state.elapsedMs,
        durationMs,
        wordsAdded,
        goalWords: state.goalWords,
        completedAt: state.completedAt,
        now: Date.now(),
      }),
    });
  },

  tick: (now, onComplete) => {
    const state = get();
    const timestamp = resolveNow(now);
    const durationMs = state.durationMinutes * 60_000;
    const wordsAdded = Math.max(0, state.currentWordCount - state.startWordCount);

    if (state.status === "running") {
      const prevTick = state.lastTickAt ?? timestamp;
      const delta = Math.max(0, timestamp - prevTick);
      const nextElapsed = Math.min(durationMs, state.elapsedMs + delta);

      if (nextElapsed >= durationMs) {
        const nextProgress = computeSprintVisualProgress({
          status: "completed",
          elapsedMs: durationMs,
          durationMs,
          wordsAdded,
          goalWords: state.goalWords,
          completedAt: timestamp,
          now: timestamp,
        });

        set({
          status: "completed",
          elapsedMs: durationMs,
          completedAt: timestamp,
          lastTickAt: timestamp,
          visualProgress: nextProgress,
        });

        onComplete?.();
        return;
      }

      const nextProgress = computeSprintVisualProgress({
        status: "running",
        elapsedMs: nextElapsed,
        durationMs,
        wordsAdded,
        goalWords: state.goalWords,
        completedAt: null,
        now: timestamp,
      });

      set({
        elapsedMs: nextElapsed,
        lastTickAt: timestamp,
        visualProgress: nextProgress,
      });
      return;
    }

    if (state.status === "completed") {
      const nextProgress = computeSprintVisualProgress({
        status: "completed",
        elapsedMs: state.elapsedMs,
        durationMs,
        wordsAdded,
        goalWords: state.goalWords,
        completedAt: state.completedAt,
        now: timestamp,
      });

      if (nextProgress !== state.visualProgress) {
        set({
          lastTickAt: timestamp,
          visualProgress: nextProgress,
        });
      }
    }
  },
}));
