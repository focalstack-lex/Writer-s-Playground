// =============================================
// StudioTopBar.tsx - Slim responsive top bar and mobile navigation drawer
// =============================================
import {
  ArrowLeft,
  Download,
  Flame,
  History,
  Menu,
  Moon,
  Palette,
  PanelLeft,
  PanelRight,
  Settings as SettingsIcon,
  Sun,
  Type,
  Volume2,
  VolumeX,
  X,
} from "@/components/ui/icons";
import { getModeConfig } from "@/lib/modes";
import type { Doc, SceneMetadata, ThemeMode } from "@/types/lantern";

export interface StudioTopBarProps {
  view: "editor" | "library";
  activeDoc: Doc | null;
  activeScene: SceneMetadata;
  themeMode: ThemeMode;
  saveStatus: "saved" | "saving";
  statusNote: string | null;
  soundActive: boolean;
  toolbarVisible: boolean;
  mobileMenuOpen: boolean;
  exportMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
  onBackToLibrary: () => void;
  onRenameDoc: (title: string) => void;
  onOpenModeDialog: () => void;
  onToggleExportMenu: () => void;
  onExportFormat: (format: "md" | "txt" | "html" | "pdf") => void;
  onToggleToolbar: () => void;
  onOpenScenePicker: () => void;
  onToggleTheme: () => void;
  onOpenHistory: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

export function StudioTopBar({
  view,
  activeDoc,
  activeScene,
  themeMode,
  saveStatus,
  statusNote,
  soundActive,
  toolbarVisible,
  mobileMenuOpen,
  exportMenuOpen,
  onToggleMobileMenu,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  onBackToLibrary,
  onRenameDoc,
  onOpenModeDialog,
  onToggleExportMenu,
  onExportFormat,
  onToggleToolbar,
  onOpenScenePicker,
  onToggleTheme,
  onOpenHistory,
  onToggleSound,
  onOpenSettings,
}: StudioTopBarProps) {
  return (
    <>
      <header
        className="lantern-chrome lantern-no-print relative z-20 flex items-center justify-between gap-2 px-3 py-2 sm:px-5"
        data-testid="lantern-topbar"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="lantern-icon-btn lg:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={onToggleMobileMenu}
            data-testid="mobile-menu-toggle"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          {view === "editor" ? (
            <button
              type="button"
              className="lantern-icon-btn"
              onClick={onBackToLibrary}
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
                onChange={(e) => onRenameDoc(e.target.value)}
                aria-label="Document title"
                className="min-w-0 max-w-[9rem] truncate rounded border border-transparent bg-transparent px-2 py-1 text-sm font-medium focus:border-[var(--border-strong)] focus:outline-none sm:max-w-xs"
                style={{ color: "var(--text-primary)" }}
              />
              <button
                type="button"
                onClick={onOpenModeDialog}
                className="hidden min-h-[30px] items-center rounded-xl border-0 px-2.5 text-xs transition-colors hover:bg-[var(--bg-surface-hover)] sm:inline-flex"
                style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-muted)" }}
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
            <span className="hidden text-xs xl:inline" style={{ color: "var(--accent-scene)" }}>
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
                onClick={onToggleExportMenu}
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
                      onClick={() => onExportFormat(fmt)}
                      className="flex min-h-[38px] w-full items-center rounded px-3 text-left text-xs hover:bg-[var(--bg-surface-hover)]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === "editor" && (
            <button
              type="button"
              className="lantern-icon-btn lg:hidden"
              onClick={onToggleToolbar}
              aria-label={toolbarVisible ? "Hide formatting toolbar" : "Show formatting toolbar"}
              aria-pressed={toolbarVisible}
            >
              <Type size={16} />
            </button>
          )}

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={onOpenScenePicker}
            aria-label="Choose scene"
            title={`Scene: ${activeScene.name}`}
            data-testid="scene-picker-toggle"
          >
            <Palette size={17} style={{ color: "var(--accent-scene)" }} />
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={onToggleTheme}
            aria-label={themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}
            data-testid="theme-toggle"
          >
            {themeMode === "night" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {view === "editor" && activeDoc && (
            <button
              type="button"
              className="lantern-icon-btn"
              onClick={onOpenHistory}
              aria-label="Version history"
              data-testid="history-toggle"
            >
              <History size={17} />
            </button>
          )}

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={onToggleSound}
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
            onClick={onOpenSettings}
            aria-label="Settings"
            data-testid="settings-toggle"
          >
            <SettingsIcon size={17} />
          </button>
        </nav>
      </header>

      {mobileMenuOpen && (
        <div
          className="lantern-chrome lantern-no-print relative z-20 flex flex-col gap-2 border-b p-4 lg:hidden"
          data-testid="mobile-drawer"
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onToggleMobileMenu();
                onToggleLeftSidebar();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 text-xs"
              style={{ borderColor: "var(--border-soft)" }}
            >
              <PanelLeft size={15} />
              <span>Manuscript</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMobileMenu();
                onToggleRightSidebar();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 text-xs"
              style={{ borderColor: "var(--border-soft)" }}
            >
              <PanelRight size={15} />
              <span>Goals</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onToggleMobileMenu();
              onOpenScenePicker();
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>Scene: {activeScene.name}</span>
            <Palette size={16} style={{ color: "var(--accent-scene)" }} />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>{themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}</span>
            {themeMode === "night" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleMobileMenu();
              onToggleSound();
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
                onToggleMobileMenu();
                onOpenHistory();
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
              onToggleMobileMenu();
              onOpenSettings();
            }}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg border px-4 text-sm"
            style={{ borderColor: "var(--border-soft)" }}
          >
            <span>Settings</span>
            <SettingsIcon size={16} />
          </button>
        </div>
      )}
    </>
  );
}
