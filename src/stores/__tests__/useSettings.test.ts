// =============================================
// useSettings.test.ts - Unit tests for persistent settings store and DOM sync
// =============================================
import { beforeEach, describe, expect, it } from "vitest";
import { db, loadSettings, saveSettings } from "@/lib/db";
import { applySettingsToDocument, useSettings } from "@/stores/useSettings";
import { DEFAULT_SETTINGS, type Settings } from "@/types/lantern";

function resetDomRoot(): void {
  const root = document.documentElement;
  delete root.dataset.theme;
  delete root.dataset.scene;
  root.style.removeProperty("--editor-font");
  root.style.removeProperty("--editor-size");
  root.style.removeProperty("--editor-measure");
  root.style.removeProperty("--editor-line-height");
  root.style.removeProperty("--panel-opacity");
}

describe("useSettings store", () => {
  beforeEach(async () => {
    await db.settings.clear();
    resetDomRoot();
    useSettings.setState({
      settings: structuredClone(DEFAULT_SETTINGS),
      loaded: false,
    });
  });

  it("loads defaults from Dexie, marks loaded, and applies DOM variables", async () => {
    expect(useSettings.getState().loaded).toBe(false);

    await useSettings.getState().load();

    const { settings, loaded } = useSettings.getState();
    expect(loaded).toBe(true);
    expect(settings).toEqual(DEFAULT_SETTINGS);

    const root = document.documentElement;
    expect(root.dataset.theme).toBe("night");
    expect(root.dataset.scene).toBe("ember-cabin");
    expect(root.style.getPropertyValue("--editor-font")).toBe("var(--font-editor-literata)");
    expect(root.style.getPropertyValue("--editor-size")).toBe("18px");
    expect(root.style.getPropertyValue("--editor-measure")).toBe("68ch");
    expect(root.style.getPropertyValue("--editor-line-height")).toBe("1.7");
    expect(root.style.getPropertyValue("--panel-opacity")).toBe("0.76");
  });

  it("persists updates to Dexie and reloads them cleanly", async () => {
    await useSettings.getState().load();
    await useSettings.getState().setSceneId("rainy-cafe");
    await useSettings.getState().updateSettings({
      editorFont: "atkinson",
      fontSize: 21,
      measure: 74,
      lineHeight: 1.85,
      livingScene: false,
    });
    await useSettings.getState().updateSound({
      enabled: true,
      typingPack: "typewriter",
      keyVolume: 0.8,
      ambienceVolume: 0.35,
      masterMuted: false,
    });
    await useSettings.getState().updateSprint({
      durationMinutes: 15,
      goalWords: 500,
    });
    await useSettings.getState().dismissOnboarding();

    const stored = await loadSettings();
    expect(stored.sceneId).toBe("rainy-cafe");
    expect(stored.editorFont).toBe("atkinson");
    expect(stored.fontSize).toBe(21);
    expect(stored.measure).toBe(74);
    expect(stored.lineHeight).toBe(1.85);
    expect(stored.livingScene).toBe(false);
    expect(stored.onboardingDismissed).toBe(true);
    expect(stored.sound).toEqual({
      enabled: true,
      typingPack: "typewriter",
      keyVolume: 0.8,
      ambienceVolume: 0.35,
      masterMuted: false,
    });
    expect(stored.sprint).toEqual({
      durationMinutes: 15,
      goalWords: 500,
    });

    // Reset memory state and verify reload hydrates from Dexie
    useSettings.setState({ settings: structuredClone(DEFAULT_SETTINGS), loaded: false });
    await useSettings.getState().load();
    expect(useSettings.getState().settings).toEqual(stored);
  });

  it("updates DOM CSS variables and clamps typography bounds", async () => {
    await useSettings.getState().updateSettings({
      editorFont: "courier",
      fontSize: 40,
      measure: 20,
      lineHeight: 3.5,
    });

    const root = document.documentElement;
    expect(root.style.getPropertyValue("--editor-font")).toBe("var(--font-editor-courier)");
    expect(root.style.getPropertyValue("--editor-size")).toBe("24px");
    expect(root.style.getPropertyValue("--editor-measure")).toBe("50ch");
    expect(root.style.getPropertyValue("--editor-line-height")).toBe("2");

    await useSettings.getState().updateSettings({
      fontSize: 8,
      measure: 120,
      lineHeight: 0.9,
    });

    expect(root.style.getPropertyValue("--editor-size")).toBe("14px");
    expect(root.style.getPropertyValue("--editor-measure")).toBe("90ch");
    expect(root.style.getPropertyValue("--editor-line-height")).toBe("1.4");

    applySettingsToDocument({
      ...DEFAULT_SETTINGS,
      editorFont: "atkinson",
      sceneId: "fuji-window",
      themeMode: "paper",
      panelOpacity: 0.5,
    });
    expect(root.dataset.theme).toBe("paper");
    expect(root.dataset.scene).toBe("fuji-window");
    expect(root.style.getPropertyValue("--editor-font")).toBe("var(--font-editor-atkinson)");
    expect(root.style.getPropertyValue("--panel-opacity")).toBe("0.8");
  });

  it("enforces panel opacity floors per theme (Night 0.65, Paper 0.80)", async () => {
    await useSettings.getState().updateSettings({ panelOpacity: 0.25 });
    expect(useSettings.getState().settings.panelOpacity).toBe(0.65);
    expect(document.documentElement.style.getPropertyValue("--panel-opacity")).toBe("0.65");

    // Switching from Night (0.65) to Paper auto-clamps up to 0.80
    await useSettings.getState().setThemeMode("paper");
    expect(useSettings.getState().settings.themeMode).toBe("paper");
    expect(useSettings.getState().settings.panelOpacity).toBe(0.8);
    expect(document.documentElement.dataset.theme).toBe("paper");
    expect(document.documentElement.style.getPropertyValue("--panel-opacity")).toBe("0.8");

    // Attempting below 0.80 in Paper clamps to 0.80
    await useSettings.getState().updateSettings({ panelOpacity: 0.72 });
    expect(useSettings.getState().settings.panelOpacity).toBe(0.8);

    // Above 1 clamps to 1
    await useSettings.getState().updateSettings({ panelOpacity: 1.5 });
    expect(useSettings.getState().settings.panelOpacity).toBe(1);

    const stored = await loadSettings();
    expect(stored.panelOpacity).toBe(1);
    expect(stored.themeMode).toBe("paper");
  });

  it("deduplicates recorded write days and persists them to Dexie", async () => {
    await useSettings.getState().recordWriteDay("2026-12-10");
    await useSettings.getState().recordWriteDay("2026-12-10");
    await useSettings.getState().recordWriteDay("2026-12-11");
    await useSettings.getState().recordWriteDay("2026-12-12");

    expect(useSettings.getState().settings.backup.activeWriteDays).toEqual([
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);

    const stored = await loadSettings();
    expect(stored.backup.activeWriteDays).toEqual([
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
  });

  it("updates backup completion and reminder dismissal timestamps", async () => {
    await useSettings.getState().recordWriteDay("2026-12-10");
    const dismissedAt = 1_765_500_000_000;
    await useSettings.getState().dismissBackupReminder(dismissedAt);

    expect(useSettings.getState().settings.backup.reminderDismissedAt).toBe(dismissedAt);

    const backedUpAt = 1_765_600_000_000;
    await useSettings.getState().markBackupCompleted(backedUpAt);

    const { backup } = useSettings.getState().settings;
    expect(backup.lastBackupAt).toBe(backedUpAt);
    expect(backup.reminderDismissedAt).toBeNull();
    expect(backup.activeWriteDays).toEqual([]);

    const stored = await loadSettings();
    expect(stored.backup.lastBackupAt).toBe(backedUpAt);
    expect(stored.backup.reminderDismissedAt).toBeNull();
    expect(stored.backup.activeWriteDays).toEqual([]);
  });

  it("replaces settings from backup restore and normalizes values", async () => {
    const restored: Settings = {
      ...structuredClone(DEFAULT_SETTINGS),
      sceneId: "night-forest",
      themeMode: "paper",
      editorFont: "courier",
      fontSize: 16,
      measure: 62,
      lineHeight: 1.6,
      panelOpacity: 0.4,
      livingScene: false,
      onboardingDismissed: true,
      backup: {
        lastBackupAt: 1_765_000_000_000,
        reminderDismissedAt: null,
        activeWriteDays: ["2026-12-01", "2026-12-01", "2026-12-02"],
      },
    };

    await useSettings.getState().replaceSettings(restored);

    const current = useSettings.getState().settings;
    expect(current.sceneId).toBe("night-forest");
    expect(current.themeMode).toBe("paper");
    expect(current.panelOpacity).toBe(0.8);
    expect(current.backup.activeWriteDays).toEqual(["2026-12-01", "2026-12-02"]);
    expect(document.documentElement.dataset.scene).toBe("night-forest");
    expect(document.documentElement.dataset.theme).toBe("paper");

    const stored = await loadSettings();
    expect(stored).toEqual(current);

    // Also verify load() handles pre-existing out-of-range DB rows gracefully
    await saveSettings({ ...restored, panelOpacity: 0.1 });
    await useSettings.getState().load();
    expect(useSettings.getState().settings.panelOpacity).toBe(0.8);
  });
});
