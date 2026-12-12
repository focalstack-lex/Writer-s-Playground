// =============================================
// useGoals.test.ts - Unit and Dexie integration tests for daily writing logs and goals
// =============================================
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  computeGoalPercent,
  formatShortDateLabel,
  getFiveDayWindow,
  shiftDateKey,
  toLocalDateKey,
  useGoals,
} from "@/stores/useGoals";
import type { DailyLog } from "@/types/lantern";

describe("useGoals store and pure helpers", () => {
  beforeEach(async () => {
    await db.dailyLogs.clear();
    useGoals.setState({
      logsByDate: {},
      selectedDateKey: toLocalDateKey(),
      loaded: false,
    });
  });

  it("formats and shifts local date keys cleanly across month and year boundaries", () => {
    expect(toLocalDateKey(new Date(2026, 11, 12))).toBe("2026-12-12");
    expect(toLocalDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(formatShortDateLabel("2026-12-12")).toBe("Dec 12");
    expect(formatShortDateLabel("2027-01-02")).toBe("Jan 2");
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("records positive and negative word deltas accurately and persists to Dexie", async () => {
    await useGoals.getState().loadLogs();
    expect(useGoals.getState().loaded).toBe(true);

    await useGoals.getState().recordWordDelta(250, "2026-12-12");
    await useGoals.getState().recordWordDelta(150, "2026-12-12");
    await useGoals.getState().recordWordDelta(-60, "2026-12-12");
    await useGoals.getState().recordWordDelta(0, "2026-12-12");
    await useGoals.getState().recordWordDelta(Number.NaN, "2026-12-12");

    const inMemory = useGoals.getState().logsByDate["2026-12-12"];
    expect(inMemory).toBeDefined();
    expect(inMemory?.wordsAdded).toBe(400);
    expect(inMemory?.wordsRemoved).toBe(60);
    expect(inMemory?.netWords).toBe(340);

    const stored = await db.dailyLogs.get("2026-12-12");
    expect(stored).toEqual(inMemory);

    // Handle net negative revision day cleanly
    await useGoals.getState().recordWordDelta(-500, "2026-12-12");
    const revised = useGoals.getState().logsByDate["2026-12-12"];
    expect(revised?.wordsAdded).toBe(400);
    expect(revised?.wordsRemoved).toBe(560);
    expect(revised?.netWords).toBe(-160);
  });

  it("persists session check-in notes and mood across store reloads while keeping word stats", async () => {
    await useGoals.getState().loadLogs();
    await useGoals.getState().recordWordDelta(620, "2026-12-12");
    await useGoals.getState().saveCheckIn(
      "2026-12-12",
      "Finished the cabin confrontation scene.",
      "focused",
    );

    const beforeReload = useGoals.getState().logsByDate["2026-12-12"];
    expect(beforeReload?.wordsAdded).toBe(620);
    expect(beforeReload?.netWords).toBe(620);
    expect(beforeReload?.note).toBe("Finished the cabin confrontation scene.");
    expect(beforeReload?.mood).toBe("focused");

    // Simulate reload by resetting memory state and re-hydrating from Dexie
    useGoals.setState({ logsByDate: {}, loaded: false });
    await useGoals.getState().loadLogs();

    const afterReload = useGoals.getState().logsByDate["2026-12-12"];
    expect(afterReload).toEqual(beforeReload);

    // Clearing mood to null persists cleanly
    await useGoals.getState().saveCheckIn("2026-12-12", "Updated reflection.", null);
    const updatedInDb = await db.dailyLogs.get("2026-12-12");
    expect(updatedInDb?.mood).toBeNull();
    expect(updatedInDb?.note).toBe("Updated reflection.");
    expect(updatedInDb?.netWords).toBe(620);
  });

  it("selects valid dates and jumps back to today", () => {
    const today = toLocalDateKey();
    useGoals.getState().selectDate("2026-12-08");
    expect(useGoals.getState().selectedDateKey).toBe("2026-12-08");

    // Ignores malformed date strings
    useGoals.getState().selectDate("not-a-date");
    expect(useGoals.getState().selectedDateKey).toBe("2026-12-08");

    useGoals.getState().jumpToToday();
    expect(useGoals.getState().selectedDateKey).toBe(today);
  });

  it("computes the 5-day calm bar window with clamped progress and selection flags", () => {
    const logs: Record<string, DailyLog> = {
      "2026-12-08": {
        dateKey: "2026-12-08",
        wordsAdded: 1500,
        wordsRemoved: 100,
        netWords: 1400,
        note: "",
        mood: "inspired",
        updatedAt: 1,
      },
      "2026-12-10": {
        dateKey: "2026-12-10",
        wordsAdded: 50,
        wordsRemoved: 200,
        netWords: -150,
        note: "Cut opening chapter",
        mood: "calm",
        updatedAt: 2,
      },
      "2026-12-12": {
        dateKey: "2026-12-12",
        wordsAdded: 500,
        wordsRemoved: 0,
        netWords: 500,
        note: "",
        mood: "focused",
        updatedAt: 3,
      },
    };

    const windowItems = getFiveDayWindow(logs, "2026-12-12", 1000);
    expect(windowItems).toHaveLength(5);
    expect(windowItems.map((item) => item.dateKey)).toEqual([
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
    expect(windowItems.map((item) => item.label)).toEqual([
      "Dec 8",
      "Dec 9",
      "Dec 10",
      "Dec 11",
      "Dec 12",
    ]);

    // Exceeds target -> clamped to 1
    expect(windowItems[0]?.progress).toBe(1);
    expect(windowItems[0]?.mood).toBe("inspired");
    expect(windowItems[0]?.isSelected).toBe(false);

    // Missed day -> calm neutral 0
    expect(windowItems[1]?.netWords).toBe(0);
    expect(windowItems[1]?.progress).toBe(0);
    expect(windowItems[1]?.mood).toBeNull();

    // Negative net words -> progress clamped to 0
    expect(windowItems[2]?.netWords).toBe(-150);
    expect(windowItems[2]?.progress).toBe(0);

    // Selected anchor day -> 50%
    expect(windowItems[4]?.progress).toBe(0.5);
    expect(windowItems[4]?.isSelected).toBe(true);

    // Zero daily target produces 0 progress without NaN
    const zeroTargetWindow = getFiveDayWindow(logs, "2026-12-12", 0);
    expect(zeroTargetWindow.every((item) => item.progress === 0)).toBe(true);
  });

  it("clamps computeGoalPercent to 0..100 integer bounds", () => {
    expect(computeGoalPercent(0, 1000)).toBe(0);
    expect(computeGoalPercent(-250, 1000)).toBe(0);
    expect(computeGoalPercent(500, 0)).toBe(0);
    expect(computeGoalPercent(500, -100)).toBe(0);
    expect(computeGoalPercent(Number.NaN, 1000)).toBe(0);
    expect(computeGoalPercent(500, Number.POSITIVE_INFINITY)).toBe(0);
    expect(computeGoalPercent(333, 1000)).toBe(33);
    expect(computeGoalPercent(500, 1000)).toBe(50);
    expect(computeGoalPercent(1000, 1000)).toBe(100);
    expect(computeGoalPercent(1850, 1000)).toBe(100);
  });
});
