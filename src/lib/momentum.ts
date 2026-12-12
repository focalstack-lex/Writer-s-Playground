// =============================================
// momentum.ts - Pure deterministic typing momentum and sprint visual progress
// =============================================

export const MOMENTUM_WINDOW_MS = 60_000;
export const DEFAULT_TARGET_WPM = 30;
export const CHARS_PER_WORD = 5;
export const RISE_TAU_MS = 4_000;
export const DECAY_TAU_MS = 18_000;
export const SPRINT_HOLD_MS = 10_000;
export const SPRINT_EASE_OUT_MS = 5_000;

const SNAP_ZERO_THRESHOLD = 0.005;

export interface MomentumSample {
  at: number;
  chars: number;
}

export interface MomentumTrackerState {
  samples: MomentumSample[];
  value: number;
  lastTickAt: number;
}

export type SprintStatus = "idle" | "running" | "paused" | "completed";

export interface SprintVisualProgressParams {
  status: SprintStatus;
  elapsedMs: number;
  durationMs: number;
  wordsAdded: number;
  goalWords: number | null;
  completedAt: number | null;
  now: number;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function pruneSamples(samples: MomentumSample[], now: number): MomentumSample[] {
  const cutoff = now - MOMENTUM_WINDOW_MS;
  return samples.filter(
    (sample) =>
      Number.isFinite(sample.at) &&
      Number.isFinite(sample.chars) &&
      sample.chars > 0 &&
      sample.at > cutoff &&
      sample.at <= now,
  );
}

export function createMomentumState(now = 0): MomentumTrackerState {
  const safeNow = Number.isFinite(now) ? now : 0;
  return {
    samples: [],
    value: 0,
    lastTickAt: safeNow,
  };
}

export function recordInsertedChars(
  state: MomentumTrackerState,
  chars: number,
  now: number,
): MomentumTrackerState {
  // Deletions and non-positive counts never lower writing momentum.
  if (!Number.isFinite(chars) || chars <= 0) {
    return state;
  }

  const safeNow = Number.isFinite(now) ? now : state.lastTickAt;
  const pruned = pruneSamples(state.samples, safeNow);

  return {
    samples: [...pruned, { at: safeNow, chars }],
    value: state.value,
    lastTickAt: state.lastTickAt,
  };
}

export function stepMomentum(
  state: MomentumTrackerState,
  now: number,
  targetWpm = DEFAULT_TARGET_WPM,
): MomentumTrackerState {
  const safeNow = Number.isFinite(now) ? now : state.lastTickAt;
  const pruned = pruneSamples(state.samples, safeNow);

  const totalChars = pruned.reduce((sum, sample) => sum + sample.chars, 0);
  const windowMinutes = MOMENTUM_WINDOW_MS / 60_000;
  const rawWpm = totalChars / CHARS_PER_WORD / windowMinutes;

  const safeTargetWpm =
    Number.isFinite(targetWpm) && targetWpm > 0 ? targetWpm : DEFAULT_TARGET_WPM;
  const raw = clampUnit(rawWpm / safeTargetWpm);

  const current = clampUnit(state.value);
  const dt = Math.max(0, safeNow - state.lastTickAt);
  const tau = raw > current ? RISE_TAU_MS : DECAY_TAU_MS;
  const alpha = dt > 0 ? 1 - Math.exp(-dt / tau) : 0;
  const smoothed = current + (raw - current) * alpha;

  // Snap asymptotic decay tail cleanly to 0 without blocking small upward steps.
  const nextValue =
    raw < SNAP_ZERO_THRESHOLD && smoothed < SNAP_ZERO_THRESHOLD
      ? 0
      : clampUnit(smoothed);

  return {
    samples: pruned,
    value: nextValue,
    lastTickAt: Math.max(state.lastTickAt, safeNow),
  };
}

export function computeSprintVisualProgress(params: SprintVisualProgressParams): number {
  const { status, elapsedMs, durationMs, wordsAdded, goalWords, completedAt, now } = params;

  if (status === "idle") {
    return 0;
  }

  if (status === "completed") {
    if (completedAt === null || !Number.isFinite(completedAt)) {
      return 0;
    }
    const safeNow = Number.isFinite(now) ? now : completedAt;
    const sinceCompleted = Math.max(0, safeNow - completedAt);

    if (sinceCompleted <= SPRINT_HOLD_MS) {
      return 1;
    }

    const easeElapsed = sinceCompleted - SPRINT_HOLD_MS;
    if (easeElapsed >= SPRINT_EASE_OUT_MS) {
      return 0;
    }

    const t = easeElapsed / SPRINT_EASE_OUT_MS;
    // Cubic smoothstep from 1 down to 0 so the room settles gently.
    return clampUnit(1 - t * t * (3 - 2 * t));
  }

  // Running or paused: prefer word goal when set, otherwise track elapsed time.
  if (goalWords !== null && Number.isFinite(goalWords) && goalWords > 0) {
    const safeWords = Number.isFinite(wordsAdded) ? Math.max(0, wordsAdded) : 0;
    return clampUnit(safeWords / goalWords);
  }

  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }

  const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  return clampUnit(safeElapsed / durationMs);
}
