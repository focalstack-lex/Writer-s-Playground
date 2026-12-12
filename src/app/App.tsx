// =============================================
// App.tsx - Lantern 3-pane Studio application shell
// =============================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LanternEditor, type LanternEditorSavePayload } from "@/components/editor/LanternEditor";
import { ModeSwitchDialog } from "@/components/editor/ModeSwitchDialog";
import { PageSheetFrame } from "@/components/editor/PageSheetFrame";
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
import { GoalsInsightsPanel } from "@/components/studio/GoalsInsightsPanel";
import { LeftIconRail } from "@/components/studio/LeftIconRail";
import { ManuscriptBinder } from "@/components/studio/ManuscriptBinder";
import { RightIconRail } from "@/components/studio/RightIconRail";
import { StudioTopBar } from "@/components/studio/StudioTopBar";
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
import { resolvePageSpec } from "@/lib/pageSizes";
import { getSceneById } from "@/lib/scenes";
import { useDocuments } from "@/stores/useDocuments";
import { useGoals } from "@/stores/useGoals";
import { useSettings } from "@/stores/useSettings";
import { useSound } from "@/stores/useSound";
import { useSprint } from "@/stores/useSprint";
import {
  DEFAULT_SETTINGS,
  type BackupPayload,
  type BinderSection,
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
  const updateStudio = useSettings((s) => s.updateStudio);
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
  const reorderDoc = useDocuments((s) => s.reorderDoc);
  const softDeleteDoc = useDocuments((s) => s.softDeleteDoc);
  const changeDocMode = useDocuments((s) => s.changeDocMode);
  const takeSnapshot = useDocuments((s) => s.takeSnapshot);

  const loadGoalLogs = useGoals((s) => s.loadLogs);
  const recordWordDelta = useGoals((s) => s.recordWordDelta);

  const soundUnlocked = useSound((s) => s.unlocked);
  const unlockAndEnableSound = useSound((s) => s.unlockAndEnable);
  const syncSoundScene = useSound((s) => s.syncScene);
  const playKeystroke = useSound((s) => s.playKey);
  const playSprintChime = useSound((s) => s.playChime);
  const sprintVisualProgress = useSprint((s) => s.visualProgress);

  const [view, setView] = useState<ViewMode>("editor");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [liveWords, setLiveWords] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [modeDialogOpen, setModeDialogOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "left" | "right">("none");
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [restoreState, setRestoreState] = useState<{
    payload: BackupPayload | null;
    summary: BackupSummary | null;
    error: string | null;
  }>({ payload: null, summary: null, error: null });

  const bootHandledRef = useRef(false);
  const changesSinceSnapshotRef = useRef(0);
  const lastSnapshotTimeRef = useRef(Date.now());
  const lastSavedWordCountRef = useRef(0);

  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? null;
  const activeScene = getSceneById(settings.sceneId);
  const activePageSpec = useMemo(
    () => resolvePageSpec(activeDoc?.mode ?? "fiction", settings.studio.pageSize),
    [activeDoc?.mode, settings.studio.pageSize],
  );
  const soundActive = soundUnlocked && !settings.sound.masterMuted && settings.sound.enabled;
  const focusMode = !settings.studio.leftSidebarOpen && !settings.studio.rightSidebarOpen;
  const { momentum, recordInsertion, reset: resetMomentum } = useMomentum(
    settings.livingScene && view === "editor",
  );

  const totalManuscriptWords = useMemo(() => {
    return docs.reduce((sum, doc) => {
      if (doc.id === activeDocId && view === "editor") return sum + liveWords;
      return sum + doc.wordCount;
    }, 0);
  }, [docs, activeDocId, view, liveWords]);

  const activeChapterNumber = useMemo(() => {
    if (!activeDoc || (activeDoc.section ?? "body") !== "body") return null;
    const bodyDocs = docs
      .filter((doc) => (doc.section ?? "body") === "body")
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    const idx = bodyDocs.findIndex((doc) => doc.id === activeDoc.id);
    return idx >= 0 ? idx + 1 : null;
  }, [activeDoc, docs]);

  useEffect(() => {
    void loadSettingsStore();
    void loadAllDocs();
    void loadGoalLogs();
  }, [loadSettingsStore, loadAllDocs, loadGoalLogs]);

  useEffect(() => {
    syncSoundScene(settings.sceneId);
  }, [settings.sceneId, syncSoundScene]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setIsDesktop(mq.matches);
      if (mq.matches) setMobileDrawer("none");
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Ctrl+F / Cmd+F opens Find & Replace in the editor.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f" && view === "editor") {
        event.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view]);

  useEffect(() => {
    if (!docsLoaded || !settingsLoaded || bootHandledRef.current) return;
    bootHandledRef.current = true;
    if (docs.length === 0 && trashedDocs.length === 0) {
      void createDoc("fiction", { title: "Chapter One", blank: true, section: "body" }).then(
        (doc) => {
          setActiveDoc(doc.id);
          setLiveWords(doc.wordCount);
          lastSavedWordCountRef.current = doc.wordCount;
          setView("editor");
        },
      );
    } else if (docs.length > 0 && !activeDocId) {
      setView("library");
    }
  }, [docsLoaded, settingsLoaded, docs.length, trashedDocs.length, activeDocId, createDoc, setActiveDoc]);

  useEffect(() => {
    if (activeDoc) {
      setLiveWords(activeDoc.wordCount);
      lastSavedWordCountRef.current = activeDoc.wordCount;
    }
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
      const wc = found?.wordCount ?? 0;
      setLiveWords(wc);
      lastSavedWordCountRef.current = wc;
      changesSinceSnapshotRef.current = 0;
      lastSnapshotTimeRef.current = Date.now();
      resetMomentum();
      setView("editor");
      setMobileMenuOpen(false);
    },
    [docs, setActiveDoc, resetMomentum],
  );

  const handleNewDoc = useCallback(
    async (mode: WritingMode, blank = false, section: BinderSection = "body") => {
      const created = await createDoc(mode, { blank, section });
      setActiveDoc(created.id);
      setLiveWords(created.wordCount);
      lastSavedWordCountRef.current = created.wordCount;
      changesSinceSnapshotRef.current = 0;
      lastSnapshotTimeRef.current = Date.now();
      resetMomentum();
      setView("editor");
    },
    [createDoc, setActiveDoc, resetMomentum],
  );

  const handleAddBinderDoc = useCallback(
    async (section: BinderSection) => {
      const mode: WritingMode = activeDoc?.mode ?? "fiction";
      const label =
        section === "front" ? "Front Matter" : section === "back" ? "Notes" : "New Chapter";
      const created = await createDoc(mode, { title: label, blank: true, section });
      setActiveDoc(created.id);
      setLiveWords(created.wordCount);
      lastSavedWordCountRef.current = created.wordCount;
      setView("editor");
    },
    [activeDoc?.mode, createDoc, setActiveDoc],
  );

  const handleBackToLibrary = useCallback(async () => {
    if (activeDoc && changesSinceSnapshotRef.current > 0) {
      await takeSnapshot(activeDoc.id, "editor-close");
      changesSinceSnapshotRef.current = 0;
    }
    setExportMenuOpen(false);
    setFindOpen(false);
    resetMomentum();
    setView("library");
  }, [activeDoc, takeSnapshot, resetMomentum]);

  const handleEditorSave = useCallback(
    async (payload: LanternEditorSavePayload) => {
      if (!activeDocId) return;
      const delta = payload.wordCount - lastSavedWordCountRef.current;
      lastSavedWordCountRef.current = payload.wordCount;
      await saveDocContent(activeDocId, payload);
      if (delta !== 0) {
        void recordWordDelta(delta);
      }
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
    [activeDocId, saveDocContent, recordWordDelta, takeSnapshot],
  );

  const handleToggleFocusMode = useCallback(() => {
    if (focusMode) {
      void updateStudio({ leftSidebarOpen: true, rightSidebarOpen: true });
    } else {
      void updateStudio({ leftSidebarOpen: false, rightSidebarOpen: false });
    }
  }, [focusMode, updateStudio]);

  const handleVersionRestored = useCallback(
    (restored: Doc) => {
      setLiveWords(restored.wordCount);
      lastSavedWordCountRef.current = restored.wordCount;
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
    await db.transaction("rw", db.docs, db.projects, db.snapshots, db.settings, db.dailyLogs, async () => {
      await db.docs.clear();
      await db.projects.clear();
      await db.snapshots.clear();
      await db.settings.clear();
      await db.dailyLogs.clear();
    });
    await replaceSettings(structuredClone(DEFAULT_SETTINGS));
    await loadAllDocs();
    await loadGoalLogs();
    setActiveDoc(null);
    setView("library");
    setSettingsOpen(false);
    showNotice("All local data cleared.");
  }, [replaceSettings, loadAllDocs, loadGoalLogs, setActiveDoc, showNotice]);

  const toggleTheme = () => void setThemeMode(settings.themeMode === "night" ? "paper" : "night");
  const showOnboarding = settingsLoaded && !settings.onboardingDismissed && view === "editor";
  const showBackupBanner = settingsLoaded && shouldShowBackupReminder(settings);

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden"
      data-testid="lantern-shell"
      data-theme={settings.themeMode}
      data-scene={settings.sceneId}
      data-focus-mode={focusMode ? "true" : "false"}
    >
      <SceneStage
        sceneId={settings.sceneId}
        size="full"
        themeMode={settings.themeMode}
        momentum={momentum}
        sprintProgress={sprintVisualProgress}
        livingEnabled={settings.livingScene}
      />

      <StudioTopBar
        view={view}
        activeDoc={activeDoc}
        activeScene={activeScene}
        themeMode={settings.themeMode}
        saveStatus={saveStatus}
        statusNote={statusNote}
        soundActive={soundActive}
        toolbarVisible={settings.studio.toolbarVisible}
        mobileMenuOpen={mobileMenuOpen}
        exportMenuOpen={exportMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
        onToggleLeftSidebar={() => {
          if (isDesktop) {
            void updateStudio({ leftSidebarOpen: !settings.studio.leftSidebarOpen });
          } else {
            setMobileDrawer((cur) => (cur === "left" ? "none" : "left"));
          }
        }}
        onToggleRightSidebar={() => {
          if (isDesktop) {
            void updateStudio({ rightSidebarOpen: !settings.studio.rightSidebarOpen });
          } else {
            setMobileDrawer((cur) => (cur === "right" ? "none" : "right"));
          }
        }}
        onBackToLibrary={() => void handleBackToLibrary()}
        onRenameDoc={(title) => activeDoc && void renameDoc(activeDoc.id, title)}
        onOpenModeDialog={() => setModeDialogOpen(true)}
        onToggleExportMenu={() => setExportMenuOpen((open) => !open)}
        onExportFormat={(fmt) => {
          setExportMenuOpen(false);
          if (activeDoc) void exportDoc(activeDoc, fmt, settings.themeMode);
        }}
        onToggleToolbar={() =>
          void updateStudio({ toolbarVisible: !settings.studio.toolbarVisible })
        }
        onOpenScenePicker={() => setScenePickerOpen(true)}
        onToggleTheme={toggleTheme}
        onOpenHistory={() => setHistoryOpen(true)}
        onToggleSound={() => setSoundOpen((open) => !open)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* 3-pane Studio workspace */}
      <div className="lantern-studio-grid">
        <LeftIconRail
          binderOpen={settings.studio.leftSidebarOpen}
          view={view}
          themeMode={settings.themeMode}
          soundActive={soundActive}
          trashedCount={trashedDocs.length}
          onToggleBinder={() =>
            void updateStudio({ leftSidebarOpen: !settings.studio.leftSidebarOpen })
          }
          onOpenLibrary={() => void handleBackToLibrary()}
          onOpenScenePicker={() => setScenePickerOpen(true)}
          onToggleSound={() => setSoundOpen((open) => !open)}
          onAddChapter={() => void handleAddBinderDoc("body")}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => {
            if (!settings.studio.leftSidebarOpen) void updateStudio({ leftSidebarOpen: true });
            window.setTimeout(() => {
              const el = document.querySelector<HTMLInputElement>('[data-testid="binder-search"]');
              el?.focus();
            }, 60);
          }}
        />

        <ManuscriptBinder
          open={isDesktop ? settings.studio.leftSidebarOpen : mobileDrawer === "left"}
          docs={docs}
          activeDocId={activeDocId}
          activeDocWords={liveWords}
          onSelectDoc={(id) => {
            setMobileDrawer("none");
            handleOpenDoc(id);
          }}
          onAddDoc={handleAddBinderDoc}
          onAddFromTemplate={(mode, section) => handleNewDoc(mode, false, section)}
          onReorderDoc={reorderDoc}
          onDeleteDoc={softDeleteDoc}
          onCloseMobile={() => setMobileDrawer("none")}
        />

        <main className="lantern-studio-canvas">
          {view === "library" ? (
            <div className="w-full max-w-4xl">
              <LibraryView
                onOpenDoc={handleOpenDoc}
                onNewDoc={(mode, blank) => handleNewDoc(mode, blank, "body")}
                onOpenScenePicker={() => setScenePickerOpen(true)}
                showBackupReminder={showBackupBanner}
                onBackupNow={handleBackupEverything}
                onDismissBackupReminder={() => void dismissBackupReminder()}
              />
            </div>
          ) : (
            <PageSheetFrame
              spec={activePageSpec}
              mode={activeDoc?.mode ?? "fiction"}
              onPageCountChange={setPageCount}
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
                  toolbarVisible={settings.studio.toolbarVisible}
                  findOpen={findOpen}
                  onCloseFind={() => setFindOpen(false)}
                  bookHeader={
                    activeDoc.mode === "screenplay"
                      ? undefined
                      : {
                          breadcrumb: activeScene.name,
                          chapterNumber: activeDoc.mode === "fiction" ? activeChapterNumber : null,
                          title: activeDoc.title,
                          onTitleChange: (title) => void renameDoc(activeDoc.id, title),
                        }
                  }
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
            </PageSheetFrame>
          )}
        </main>

        <GoalsInsightsPanel
          open={isDesktop ? settings.studio.rightSidebarOpen : mobileDrawer === "right"}
          totalManuscriptWords={totalManuscriptWords}
          onOpenSettings={() => setSettingsOpen(true)}
          onCloseMobile={() => setMobileDrawer("none")}
        />

        <RightIconRail
          goalsOpen={settings.studio.rightSidebarOpen}
          focusMode={focusMode}
          toolbarVisible={settings.studio.toolbarVisible}
          findOpen={findOpen}
          inEditor={view === "editor" && Boolean(activeDoc)}
          onToggleGoals={() =>
            void updateStudio({ rightSidebarOpen: !settings.studio.rightSidebarOpen })
          }
          onToggleFocusMode={handleToggleFocusMode}
          onToggleToolbar={() =>
            void updateStudio({ toolbarVisible: !settings.studio.toolbarVisible })
          }
          onToggleFind={() => setFindOpen((open) => !open)}
          onOpenHistory={() => setHistoryOpen(true)}
          onOpenExport={() => setExportMenuOpen((open) => !open)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </div>

      <footer
        className="lantern-chrome lantern-no-print relative z-20 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-1.5 text-xs sm:px-6"
        style={{ color: "var(--text-muted)" }}
        data-testid="lantern-footer"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span data-testid="word-count">
            {view === "editor"
              ? `${liveWords} ${liveWords === 1 ? "word" : "words"}`
              : `${docs.length} ${docs.length === 1 ? "document" : "documents"}`}
          </span>
          {view === "editor" && activeDoc && (
            <span data-testid="page-metrics" className="hidden sm:inline">
              {activePageSpec.pageless
                ? "Pageless"
                : `Page 1 of ${pageCount} · ${activePageSpec.label} (${activePageSpec.dimensionsLabel})${
                    activeDoc.mode === "screenplay" ? ` · ~${pageCount} min` : ""
                  }`}
            </span>
          )}
        </div>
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
