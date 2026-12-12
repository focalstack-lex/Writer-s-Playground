// =============================================
// App.tsx - Lantern integrated v1 application shell
// =============================================
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Flame,
  History,
  Menu,
  Moon,
  Palette,
  Settings as SettingsIcon,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "@/components/ui/icons";
import { LanternEditor, type LanternEditorSavePayload } from "@/components/editor/LanternEditor";
import { ModeSwitchDialog } from "@/components/editor/ModeSwitchDialog";
import { VersionHistoryDrawer } from "@/components/history/VersionHistoryDrawer";
import { LibraryView } from "@/components/library/LibraryView";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { ScenePicker } from "@/components/scenes/ScenePicker";
import { SceneStage } from "@/components/scenes/SceneStage";
import { useMomentum } from "@/components/scenes/useMomentum";
import { RestoreBackupModal } from "@/components/settings/RestoreBackupModal";
import { SettingsDrawer } from "@/components/settings/SettingsDrawer";
import { SoundMixerPopover } from "@/components/sound/SoundMixerPopover";
import { SprintWidget } from "@/components/sprint/SprintWidget";
import {
  downloadFullBackup,
  restoreBackup,
  shouldShowBackupReminder,
  validateBackupText,
  type BackupSummary,
} from "@/lib/backup";
import { db } from "@/lib/db";
import { exportDoc } from "@/lib/export";
import { getModeConfig } from "@/lib/modes";
import { getSceneById } from "@/lib/scenes";
import { useDocuments } from "@/stores/useDocuments";
import { useSettings } from "@/stores/useSettings";
import { useSound } from "@/stores/useSound";
import { useSprint } from "@/stores/useSprint";
import {
  DEFAULT_SETTINGS,
  type BackupPayload,
  type Doc,
  type WritingMode,
} from "@/types/lantern";

type ViewMode = "editor" | "library";
const SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;
const SNAPSHOT_CHANGE_THRESHOLD = 100;

export function App() {
  const settings = useSettings((s) => s.settings);
  const settingsLoaded = useSettings((s) => s.loaded);
  const loadSettingsStore = useSettings((s) => s.load);
  const setThemeMode = useSettings((s) => s.setThemeMode);
  const setSceneId = useSettings((s) => s.setSceneId);
  const markBackupCompleted = useSettings((s) => s.markBackupCompleted);
  const dismissBackupReminder = useSettings((s) => s.dismissBackupReminder);
  const dismissOnboarding = useSettings((s) => s.dismissOnboarding);
  const replaceSettings = useSettings((s) => s.replaceSettings);

  const docs = useDocuments((s) => s.docs);
  const trashedDocs = useDocuments((s) => s.trashedDocs);
  const activeDocId = useDocuments((s) => s.activeDocId);
  const docsLoaded = useDocuments((s) => s.loaded);
  const loadAllDocs = useDocuments((s) => s.loadAll);
  const createDoc = useDocuments((s) => s.createDoc);
  const setActiveDoc = useDocuments((s) => s.setActiveDoc);
  const saveDocContent = useDocuments((s) => s.saveDocContent);
  const renameDoc = useDocuments((s) => s.renameDoc);
  const changeDocMode = useDocuments((s) => s.changeDocMode);
  const takeSnapshot = useDocuments((s) => s.takeSnapshot);

  const soundUnlocked = useSound((s) => s.unlocked);
  const unlockAndEnableSound = useSound((s) => s.unlockAndEnable);
  const syncSoundScene = useSound((s) => s.syncScene);
  const playKeystroke = useSound((s) => s.playKey);
  const playSprintChime = useSound((s) => s.playChime);
  const sprintVisualProgress = useSprint((s) => s.visualProgress);

  const [view, setView] = useState<ViewMode>("editor");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [liveWords, setLiveWords] = useState(0);
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [modeDialogOpen, setModeDialogOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [restoreState, setRestoreState] = useState<{
    payload: BackupPayload | null;
    summary: BackupSummary | null;
    error: string | null;
  }>({ payload: null, summary: null, error: null });

  const bootHandledRef = useRef(false);
  const changesSinceSnapshotRef = useRef(0);
  const lastSnapshotTimeRef = useRef(Date.now());

  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? null;
  const activeScene = getSceneById(settings.sceneId);
  const soundActive = soundUnlocked && !settings.sound.masterMuted && settings.sound.enabled;
  const { momentum, recordInsertion, reset: resetMomentum } = useMomentum(
    settings.livingScene && view === "editor",
  );

  useEffect(() => {
    void loadSettingsStore();
    void loadAllDocs();
  }, [loadSettingsStore, loadAllDocs]);

  useEffect(() => {
    syncSoundScene(settings.sceneId);
  }, [settings.sceneId, syncSoundScene]);

  useEffect(() => {
    if (!docsLoaded || !settingsLoaded || bootHandledRef.current) return;
    bootHandledRef.current = true;
    if (docs.length === 0 && trashedDocs.length === 0) {
      void createDoc("essay", { title: "Untitled", blank: true }).then((doc) => {
        setActiveDoc(doc.id);
        setLiveWords(doc.wordCount);
        setView("editor");
      });
    } else if (docs.length > 0 && !activeDocId) {
      setView("library");
    }
  }, [docsLoaded, settingsLoaded, docs.length, trashedDocs.length, activeDocId, createDoc, setActiveDoc]);

  useEffect(() => {
    if (activeDoc) setLiveWords(activeDoc.wordCount);
  }, [activeDoc]);

  const showNotice = useCallback((message: string) => {
    setStatusNote(message);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  const handleOpenDoc = useCallback(
    (id: string) => {
      setActiveDoc(id);
      const found = docs.find((d) => d.id === id);
      setLiveWords(found?.wordCount ?? 0);
      changesSinceSnapshotRef.current = 0;
      lastSnapshotTimeRef.current = Date.now();
      resetMomentum();
      setView("editor");
      setMobileMenuOpen(false);
    },
    [docs, setActiveDoc, resetMomentum],
  );

  const handleNewDoc = useCallback(
    async (mode: WritingMode, blank = false) => {
      const created = await createDoc(mode, { blank });
      setActiveDoc(created.id);
      setLiveWords(created.wordCount);
      changesSinceSnapshotRef.current = 0;
      lastSnapshotTimeRef.current = Date.now();
      resetMomentum();
      setView("editor");
    },
    [createDoc, setActiveDoc, resetMomentum],
  );

  const handleBackToLibrary = useCallback(async () => {
    if (activeDoc && changesSinceSnapshotRef.current > 0) {
      await takeSnapshot(activeDoc.id, "editor-close");
      changesSinceSnapshotRef.current = 0;
    }
    setExportMenuOpen(false);
    resetMomentum();
    setView("library");
  }, [activeDoc, takeSnapshot, resetMomentum]);

  const handleEditorSave = useCallback(
    async (payload: LanternEditorSavePayload) => {
      if (!activeDocId) return;
      await saveDocContent(activeDocId, payload);
      changesSinceSnapshotRef.current += 1;
      const elapsed = Date.now() - lastSnapshotTimeRef.current;
      if (
        changesSinceSnapshotRef.current >= SNAPSHOT_CHANGE_THRESHOLD ||
        elapsed >= SNAPSHOT_INTERVAL_MS
      ) {
        await takeSnapshot(activeDocId, "interval");
        changesSinceSnapshotRef.current = 0;
        lastSnapshotTimeRef.current = Date.now();
      }
    },
    [activeDocId, saveDocContent, takeSnapshot],
  );

  const handleVersionRestored = useCallback(
    (restored: Doc) => {
      setLiveWords(restored.wordCount);
      setEditorResetKey((k) => k + 1);
      setHistoryOpen(false);
      showNotice("Version restored.");
    },
    [showNotice],
  );

  const handleModeSwitch = useCallback(
    async (nextMode: WritingMode) => {
      if (!activeDoc) return;
      await changeDocMode(activeDoc.id, nextMode);
      setModeDialogOpen(false);
      showNotice(`Mode switched to ${getModeConfig(nextMode).label}.`);
    },
    [activeDoc, changeDocMode, showNotice],
  );

  const handleBackupEverything = useCallback(async () => {
    await downloadFullBackup(true);
    await markBackupCompleted(Date.now());
    showNotice("Backup saved.");
  }, [markBackupCompleted, showNotice]);

  const handleRestoreFile = useCallback((file: File) => {
    void file.text().then((raw) => {
      const parsed = validateBackupText(raw);
      setRestoreState(
        parsed.ok
          ? { payload: parsed.payload, summary: parsed.summary, error: null }
          : { payload: null, summary: null, error: parsed.error },
      );
    });
  }, []);

  const handleConfirmRestore = useCallback(
    async (mode: "merge" | "replace") => {
      if (!restoreState.payload) return;
      if (mode === "replace") await downloadFullBackup(true);
      await restoreBackup(restoreState.payload, mode);
      await loadAllDocs();
      await loadSettingsStore();
      setEditorResetKey((k) => k + 1);
      setRestoreState({ payload: null, summary: null, error: null });
      showNotice(mode === "merge" ? "Backup merged." : "Backup restored.");
    },
    [restoreState.payload, loadAllDocs, loadSettingsStore, showNotice],
  );

  const handleClearAllData = useCallback(async () => {
    await db.transaction("rw", db.docs, db.projects, db.snapshots, db.settings, async () => {
      await db.docs.clear();
      await db.projects.clear();
      await db.snapshots.clear();
      await db.settings.clear();
    });
    await replaceSettings(structuredClone(DEFAULT_SETTINGS));
    await loadAllDocs();
    setActiveDoc(null);
    setView("library");
    setSettingsOpen(false);
    showNotice("All local data cleared.");
  }, [replaceSettings, loadAllDocs, setActiveDoc, showNotice]);

  const toggleTheme = () => void setThemeMode(settings.themeMode === "night" ? "paper" : "night");
  const showOnboarding = settingsLoaded && !settings.onboardingDismissed && view === "editor";
  const showBackupBanner = settingsLoaded && shouldShowBackupReminder(settings);

  return (
    <div
      className="relative flex min-h-full flex-col"
      data-testid="lantern-shell"
      data-theme={settings.themeMode}
      data-scene={settings.sceneId}
    >
      <SceneStage
        sceneId={settings.sceneId}
        size="full"
        themeMode={settings.themeMode}
        momentum={momentum}
        sprintProgress={sprintVisualProgress}
        livingEnabled={settings.livingScene}
      />

      <header
        className="lantern-chrome lantern-no-print relative z-20 flex items-center justify-between gap-2 border-b px-3 py-2 sm:px-6"
        data-testid="lantern-topbar"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="lantern-icon-btn md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
            data-testid="mobile-menu-toggle"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          {view === "editor" ? (
            <button
              type="button"
              className="lantern-icon-btn"
              onClick={() => void handleBackToLibrary()}
              aria-label="Back to library"
              data-testid="back-to-library"
            >
              <ArrowLeft size={17} />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Flame size={18} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
              <span className="lantern-brand text-lg tracking-wide">Lantern</span>
            </div>
          )}

          {view === "editor" && activeDoc && (
            <>
              <label className="sr-only" htmlFor="lantern-doc-title">
                Document title
              </label>
              <input
                id="lantern-doc-title"
                type="text"
                value={activeDoc.title}
                onChange={(e) => void renameDoc(activeDoc.id, e.target.value)}
                aria-label="Document title"
                className="min-w-0 max-w-[10rem] truncate rounded border border-transparent bg-transparent px-2 py-1 text-sm font-medium focus:border-[var(--border-strong)] focus:outline-none sm:max-w-xs"
                style={{ color: "var(--text-primary)" }}
              />
              <button
                type="button"
                onClick={() => setModeDialogOpen(true)}
                className="hidden min-h-[32px] items-center rounded border px-2 text-xs hover:bg-[var(--bg-surface-hover)] sm:inline-flex"
                style={{ borderColor: "var(--border-soft)", color: "var(--text-muted)" }}
                data-testid="mode-switch-toggle"
              >
                {getModeConfig(activeDoc.mode).label}
              </button>
              <span
                className="hidden items-center gap-1.5 text-xs sm:inline-flex"
                style={{ color: "var(--text-muted)" }}
                data-testid="save-status"
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      saveStatus === "saving" ? "var(--accent-scene)" : "var(--text-muted)",
                  }}
                />
                {saveStatus === "saving" ? "Saving" : "Saved"}
              </span>
            </>
          )}

          {statusNote && (
            <span className="hidden text-xs lg:inline" style={{ color: "var(--accent-scene)" }}>
              {statusNote}
            </span>
          )}
        </div>

        <nav aria-label="Workspace controls" className="hidden items-center gap-1 md:flex">
          {view === "editor" && activeDoc && (
            <div className="relative">
              <button
                type="button"
                className="lantern-icon-btn"
                onClick={() => setExportMenuOpen((open) => !open)}
                aria-label="Export document"
                aria-expanded={exportMenuOpen}
                data-testid="export-menu-toggle"
              >
                <Download size={17} />
              </button>
              {exportMenuOpen && (
                <div
                  className="lantern-chrome absolute right-0 top-11 z-30 w-44 rounded-lg border p-1 shadow-lg"
                  style={{ borderColor: "var(--border-soft)" }}
                  data-testid="export-menu"
                >
                  {(
                    [
                      ["md", "Markdown (.md)"],
                      ["txt", "Plain text (.txt)"],
                      ["html", "HTML (.html)"],
                      ["pdf", "Print / PDF"],
                    ] as const
                  ).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void exportDoc(activeDoc, fmt, settings.themeMode);
                      }}
                      className="flex min-h-[38px] w-full items-center rounded px-3 text-left text-xs hover:bg-[var(--bg-surface-hover)]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={() => setScenePickerOpen(true)}
            aria-label="Choose scene"
            title={`Scene: ${activeScene.name}`}
            data-testid="scene-picker-toggle"
          >
            <Palette size={17} style={{ color: "var(--accent-scene)" }} />
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={toggleTheme}
            aria-label={settings.themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}
            data-testid="theme-toggle"
          >
            {settings.themeMode === "night" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {view === "editor" && activeDoc && (
            <button
              type="button"
              className="lantern-icon-btn"
              onClick={() => setHistoryOpen(true)}
              aria-label="Version history"
              data-testid="history-toggle"
            >
              <History size={17} />
            </button>
          )}

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={() => setSoundOpen((open) => !open)}
            aria-label={soundActive ? "Sound mixer (active)" : "Sound mixer (muted)"}
            data-testid="sound-toggle"
          >
            {soundActive ? (
              <Volume2 size={17} style={{ color: "var(--accent-scene)" }} />
            ) : (
              <VolumeX size={17} />
            )}
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            data-testid="settings-toggle"
          >
            <SettingsIcon size={17} />
          </button>
        </nav>
      </header>

      {mobileMenuOpen && (
        <div
          className="lantern-chrome lantern-no-print relative z-20 flex flex-col gap-2 border-b p-4 md:hidden"
          data-testid="mobile-drawer"
        >
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setScenePickerOpen(true);
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>Scene: {activeScene.name}</span>
            <Palette size={16} style={{ color: "var(--accent-scene)" }} />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>{settings.themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}</span>
            {settings.themeMode === "night" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSoundOpen(true);
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>Sound mixer</span>
            {soundActive ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          {view === "editor" && activeDoc && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setHistoryOpen(true);
              }}
              className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
              style={{ borderColor: "var(--border-soft)" }}
            >
              <span>Version history</span>
              <History size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSettingsOpen(true);
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>Settings</span>
            <SettingsIcon size={16} />
          </button>
        </div>
      )}

      <main className="relative z-10 flex flex-1 justify-center px-3 py-5 sm:px-6 sm:py-8">
        {view === "library" ? (
          <div className="w-full max-w-4xl">
            <LibraryView
              onOpenDoc={handleOpenDoc}
              onNewDoc={handleNewDoc}
              onOpenScenePicker={() => setScenePickerOpen(true)}
              showBackupReminder={showBackupBanner}
              onBackupNow={handleBackupEverything}
              onDismissBackupReminder={() => void dismissBackupReminder()}
            />
          </div>
        ) : (
          <section
            aria-label="Writing page"
            className="lantern-panel flex w-full max-w-3xl flex-col rounded-xl p-4 sm:p-8 lg:p-10"
            data-testid="writing-panel"
          >
            {showOnboarding && (
              <div className="mb-6">
                <OnboardingCard
                  open={showOnboarding}
                  onBegin={() => {
                    unlockAndEnableSound(settings.sceneId);
                    void dismissOnboarding();
                  }}
                  onSkip={() => void dismissOnboarding()}
                />
              </div>
            )}

            {activeDoc ? (
              <LanternEditor
                key={`${activeDoc.id}-${editorResetKey}`}
                docId={activeDoc.id}
                mode={activeDoc.mode}
                initialContent={activeDoc.contentJSON}
                onSave={handleEditorSave}
                onSaveStatusChange={setSaveStatus}
                onWordCountChange={setLiveWords}
                onCharInserted={recordInsertion}
                onEditorKeyDown={playKeystroke}
              />
            ) : (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Preparing your page...
              </p>
            )}
          </section>
        )}
      </main>

      <footer
        className="lantern-chrome lantern-no-print relative z-20 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-xs sm:px-6"
        style={{ color: "var(--text-muted)" }}
        data-testid="lantern-footer"
      >
        <span data-testid="word-count">
          {view === "editor"
            ? `${liveWords} ${liveWords === 1 ? "word" : "words"}`
            : `${docs.length} ${docs.length === 1 ? "document" : "documents"}`}
        </span>
        <SprintWidget currentWordCount={liveWords} onSprintComplete={playSprintChime} />
      </footer>

      <ScenePicker
        open={scenePickerOpen}
        activeSceneId={settings.sceneId}
        themeMode={settings.themeMode}
        onSelect={(id) => void setSceneId(id)}
        onClose={() => setScenePickerOpen(false)}
      />

      <SoundMixerPopover
        open={soundOpen}
        onClose={() => setSoundOpen(false)}
        sceneId={settings.sceneId}
      />

      <VersionHistoryDrawer
        open={historyOpen}
        docId={activeDoc?.id ?? null}
        onClose={() => setHistoryOpen(false)}
        onRestored={handleVersionRestored}
      />

      {activeDoc && (
        <ModeSwitchDialog
          open={modeDialogOpen}
          currentMode={activeDoc.mode}
          onConfirm={handleModeSwitch}
          onClose={() => setModeDialogOpen(false)}
        />
      )}

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onBackupEverything={handleBackupEverything}
        onRestoreBackupFile={handleRestoreFile}
        onExportAll={handleBackupEverything}
        onClearAllData={handleClearAllData}
      />

      <RestoreBackupModal
        payload={restoreState.payload}
        summary={restoreState.summary}
        error={restoreState.error}
        onConfirm={handleConfirmRestore}
        onClose={() => setRestoreState({ payload: null, summary: null, error: null })}
      />
    </div>
  );
}
