// =============================================
// momentum.test.ts - Unit tests for typing momentum and sprint visual progress
// =============================================
import { describe, expect, it } from "vitest";
import {
  CHARS_PER_WORD,
  DECAY_TAU_MS,
  DEFAULT_TARGET_WPM,
  MOMENTUM_WINDOW_MS,
  RISE_TAU_MS,
  SPRINT_EASE_OUT_MS,
  SPRINT_HOLD_MS,
  computeSprintVisualProgress,
  createMomentumState,
  recordInsertedChars,
  stepMomentum,
  type MomentumTrackerState,
} from "@/lib/momentum";
import { useSprint } from "@/stores/useSprint";

describe("momentum constants", () => {
  it("exposes the spec constants", () => {
    expect(MOMENTUM_WINDOW_MS).toBe(60_000);
    expect(DEFAULT_TARGET_WPM).toBe(30);
    expect(CHARS_PER_WORD).toBe(5);
    expect(RISE_TAU_MS).toBe(4_000);
    expect(DECAY_TAU_MS).toBe(18_000);
    expect(SPRINT_HOLD_MS).toBe(10_000);
    expect(SPRINT_EASE_OUT_MS).toBe(5_000);
  });
});

describe("momentum tracker", () => {
  it("rises smoothly to ~92% of target over 10s when rolling window holds 30 wpm", () => {
    let state = createMomentumState(0);
    // 30 wpm * 5 chars/word = 150 chars across the 60s rolling window.
    state = recordInsertedChars(state, 150, 0);

    let prev = state.value;
    for (let t = 500; t <= 10_000; t += 500) {
      state = stepMomentum(state, t);
      expect(state.value).toBeGreaterThan(prev);
      expect(state.value).toBeLessThanOrEqual(1);
      prev = state.value;
    }

    // 1 - exp(-10000 / 4000) ~= 0.9179
    expect(state.value).toBeGreaterThan(0.9);
    expect(state.value).toBeLessThan(0.94);
  });

  it("rises smoothly and monotonically toward 1 during steady 30 wpm typing", () => {
    let state = createMomentumState(0);
    // 30 wpm = 150 chars/min = 1.25 chars per 500ms tick (5 chars every 2s).
    let prev = 0;

    for (let t = 500; t <= 70_000; t += 500) {
      if (t % 2_000 === 0) {
        state = recordInsertedChars(state, 5, t);
      }
      state = stepMomentum(state, t);
      expect(state.value).toBeGreaterThanOrEqual(prev);
      expect(state.value).toBeLessThanOrEqual(1);
      prev = state.value;
    }

    expect(state.value).toBeGreaterThan(0.95);
    expect(state.value).toBeLessThanOrEqual(1);
  });

  it("decays smoothly toward 0 over ~45s after typing stops and snaps cleanly to 0", () => {
    // Start at full momentum right as the window has emptied (no recent samples).
    let state: MomentumTrackerState = {
      samples: [],
      value: 1,
      lastTickAt: 0,
    };

    let prev = state.value;
    for (let t = 500; t <= 45_000; t += 500) {
      state = stepMomentum(state, t);
      expect(state.value).toBeLessThan(prev);
      expect(state.value).toBeGreaterThanOrEqual(0);
      prev = state.value;
    }

    // exp(-45000 / 18000) ~= 0.0821
    expect(state.value).toBeGreaterThan(0.06);
    expect(state.value).toBeLessThan(0.11);

    // Continue idle ticks until exponential tail snaps below 0.005 cleanly to 0.
    for (let t = 45_500; t <= 110_000; t += 500) {
      state = stepMomentum(state, t);
    }
    expect(state.value).toBe(0);
  });

  it("decays smoothly back to 0 after stopping a steady 30 wpm session", () => {
    let state = createMomentumState(0);
    for (let t = 1_000; t <= 65_000; t += 1_000) {
      state = recordInsertedChars(state, 2.5, t);
      state = stepMomentum(state, t);
    }
    const peak = state.value;
    expect(peak).toBeGreaterThan(0.9);

    // Once two 1s samples age out (raw <= 58/60 < peak), momentum decays monotonically to 0.
    state = stepMomentum(state, 67_000);
    let prev = state.value;
    for (let t = 67_500; t <= 210_000; t += 500) {
      state = stepMomentum(state, t);
      expect(state.value).toBeLessThanOrEqual(prev);
      prev = state.value;
    }
    expect(state.value).toBe(0);
  });

  it("never lowers momentum on deletions or non-positive char counts", () => {
    let state = createMomentumState(0);
    state = recordInsertedChars(state, 150, 1_000);
    state = stepMomentum(state, 6_000);
    const beforeDelete = state;

    const afterZero = recordInsertedChars(beforeDelete, 0, 6_100);
    const afterNegative = recordInsertedChars(afterZero, -12, 6_200);
    const afterLargeDelete = recordInsertedChars(afterNegative, -500, 6_300);
    const afterNaN = recordInsertedChars(afterLargeDelete, Number.NaN, 6_400);

    expect(afterZero).toBe(beforeDelete);
    expect(afterNegative).toBe(beforeDelete);
    expect(afterLargeDelete).toBe(beforeDelete);
    expect(afterNaN).toBe(beforeDelete);

    const stepped = stepMomentum(afterNaN, 7_000);
    expect(stepped.value).toBeGreaterThan(beforeDelete.value);
  });

  it("prunes samples older than the 60s rolling window", () => {
    let state = createMomentumState(0);
    state = recordInsertedChars(state, 150, 1_000);
    expect(state.samples).toHaveLength(1);

    // At t = 62_000, the sample from t = 1_000 is 61s old and must be pruned.
    state = recordInsertedChars(state, 10, 62_000);
    expect(state.samples).toEqual([{ at: 62_000, chars: 10 }]);
  });

  it("respects custom targetWpm and clamps values to 0..1", () => {
    let state = createMomentumState(0);
    // 300 chars in 60s = 60 wpm; against 30 wpm target raw clamps to 1.
    state = recordInsertedChars(state, 300, 0);
    state = stepMomentum(state, 40_000, 30);
    expect(state.value).toBeLessThanOrEqual(1);
    expect(state.value).toBeGreaterThan(0.99);

    // Against 120 wpm target, 60 wpm is 0.5 raw.
    let highTarget = createMomentumState(0);
    highTarget = recordInsertedChars(highTarget, 300, 0);
    highTarget = stepMomentum(highTarget, 40_000, 120);
    expect(highTarget.value).toBeGreaterThan(0.49);
    expect(highTarget.value).toBeLessThanOrEqual(0.5);
  });
});

describe("computeSprintVisualProgress", () => {
  it("returns 0 when sprint is idle", () => {
    expect(
      computeSprintVisualProgress({
        status: "idle",
        elapsedMs: 10_000,
        durationMs: 60_000,
        wordsAdded: 100,
        goalWords: 200,
        completedAt: null,
        now: 10_000,
      }),
    ).toBe(0);
  });

  it("tracks elapsed time fraction when no word goal is set", () => {
    const base = {
      status: "running" as const,
      durationMs: 25 * 60_000,
      wordsAdded: 42,
      goalWords: null,
      completedAt: null,
      now: 1_000,
    };

    expect(computeSprintVisualProgress({ ...base, elapsedMs: 0 })).toBe(0);
    expect(computeSprintVisualProgress({ ...base, elapsedMs: 12.5 * 60_000 })).toBeCloseTo(
      0.5,
      5,
    );
    expect(computeSprintVisualProgress({ ...base, elapsedMs: 30 * 60_000 })).toBe(1);
    expect(
      computeSprintVisualProgress({
        ...base,
        status: "paused",
        elapsedMs: 6.25 * 60_000,
      }),
    ).toBeCloseTo(0.25, 5);
  });

  it("tracks word-goal fraction when goalWords > 0", () => {
    const base = {
      status: "running" as const,
      elapsedMs: 60_000,
      durationMs: 25 * 60_000,
      goalWords: 500,
      completedAt: null,
      now: 60_000,
    };

    expect(computeSprintVisualProgress({ ...base, wordsAdded: 0 })).toBe(0);
    expect(computeSprintVisualProgress({ ...base, wordsAdded: 250 })).toBeCloseTo(0.5, 5);
    expect(computeSprintVisualProgress({ ...base, wordsAdded: 750 })).toBe(1);
    expect(computeSprintVisualProgress({ ...base, wordsAdded: -10 })).toBe(0);
  });

  it("holds at 1 for 10s on completion then eases smoothly to 0 over 5s", () => {
    const completedAt = 100_000;
    const base = {
      status: "completed" as const,
      elapsedMs: 25 * 60_000,
      durationMs: 25 * 60_000,
      wordsAdded: 500,
      goalWords: 500,
      completedAt,
    };

    // Hold phase: [0s, 10s] after completion stays at 1.
    expect(computeSprintVisualProgress({ ...base, now: completedAt })).toBe(1);
    expect(computeSprintVisualProgress({ ...base, now: completedAt + 5_000 })).toBe(1);
    expect(computeSprintVisualProgress({ ...base, now: completedAt + SPRINT_HOLD_MS })).toBe(1);

    // Ease-out phase: (10s, 15s) decreases smoothly from 1 to 0, passing 0.5 at midpoint.
    const quarterEase = computeSprintVisualProgress({
      ...base,
      now: completedAt + SPRINT_HOLD_MS + SPRINT_EASE_OUT_MS * 0.25,
    });
    const halfEase = computeSprintVisualProgress({
      ...base,
      now: completedAt + SPRINT_HOLD_MS + SPRINT_EASE_OUT_MS * 0.5,
    });
    const threeQuarterEase = computeSprintVisualProgress({
      ...base,
      now: completedAt + SPRINT_HOLD_MS + SPRINT_EASE_OUT_MS * 0.75,
    });

    expect(quarterEase).toBeLessThan(1);
    expect(quarterEase).toBeGreaterThan(halfEase);
    expect(halfEase).toBeCloseTo(0.5, 5);
    expect(threeQuarterEase).toBeLessThan(halfEase);
    expect(threeQuarterEase).toBeGreaterThan(0);

    // Fully settled at 15s and beyond.
    expect(
      computeSprintVisualProgress({
        ...base,
        now: completedAt + SPRINT_HOLD_MS + SPRINT_EASE_OUT_MS,
      }),
    ).toBe(0);
    expect(
      computeSprintVisualProgress({
        ...base,
        now: completedAt + SPRINT_HOLD_MS + SPRINT_EASE_OUT_MS + 30_000,
      }),
    ).toBe(0);
  });
});

describe("useSprint store", () => {
  it("runs lifecycle, triggers onComplete once, and eases visualProgress after completion", () => {
    const store = useSprint.getState();
    store.reset();
    store.configure(1, null);
    expect(useSprint.getState().durationMinutes).toBe(1);
    expect(useSprint.getState().goalWords).toBeNull();

    let completions = 0;
    const onComplete = () => {
      completions += 1;
    };

    useSprint.getState().start(120, 1_000);
    expect(useSprint.getState().status).toBe("running");
    expect(useSprint.getState().startWordCount).toBe(120);

    // Halfway through 1-minute sprint.
    useSprint.getState().tick(31_000, onComplete);
    expect(useSprint.getState().elapsedMs).toBe(30_000);
    expect(useSprint.getState().visualProgress).toBeCloseTo(0.5, 5);
    expect(completions).toBe(0);

    // Pause freezes elapsed time.
    useSprint.getState().pause(31_000);
    expect(useSprint.getState().status).toBe("paused");
    useSprint.getState().tick(50_000, onComplete);
    expect(useSprint.getState().elapsedMs).toBe(30_000);

    // Resume and complete.
    useSprint.getState().resume(50_000);
    useSprint.getState().tick(80_000, onComplete);
    expect(useSprint.getState().status).toBe("completed");
    expect(useSprint.getState().visualProgress).toBe(1);
    expect(completions).toBe(1);

    // Hold for 10s, then ease to 0 over 5s without re-firing onComplete.
    useSprint.getState().tick(90_000, onComplete);
    expect(useSprint.getState().visualProgress).toBe(1);
    useSprint.getState().tick(92_500, onComplete);
    expect(useSprint.getState().visualProgress).toBeCloseTo(0.5, 5);
    useSprint.getState().tick(95_000, onComplete);
    expect(useSprint.getState().visualProgress).toBe(0);
    expect(completions).toBe(1);

    // Reset back to clean idle state.
    useSprint.getState().reset();
    expect(useSprint.getState().status).toBe("idle");
    expect(useSprint.getState().visualProgress).toBe(0);
  });

  it("tracks word-goal progress live via updateWordCount", () => {
    const store = useSprint.getState();
    store.reset();
    store.configure(25, 200);
    store.start(50, 10_000);

    useSprint.getState().updateWordCount(150);
    expect(useSprint.getState().visualProgress).toBeCloseTo(0.5, 5);

    useSprint.getState().updateWordCount(300);
    expect(useSprint.getState().visualProgress).toBe(1);

    useSprint.getState().reset();
  });
});
