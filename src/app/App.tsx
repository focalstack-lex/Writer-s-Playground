// =============================================
// App.tsx - Lantern M0 application shell
// =============================================
import { useEffect, useState } from "react";
import {
  Flame,
  History,
  Menu,
  Moon,
  Palette,
  Settings as SettingsIcon,
  Sun,
  Timer,
  VolumeX,
  X,
} from "@/components/ui/icons";
import { SCENES, getSceneById } from "@/lib/scenes";
import {
  DEFAULT_SETTINGS,
  clampPanelOpacity,
  type SceneId,
  type ThemeMode,
} from "@/types/lantern";

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(DEFAULT_SETTINGS.themeMode);
  const [sceneId, setSceneId] = useState<SceneId>(DEFAULT_SETTINGS.sceneId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("Untitled");
  const [draftText, setDraftText] = useState("");

  const activeScene = getSceneById(sceneId);
  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeMode;
    root.dataset.scene = sceneId;
    root.style.setProperty(
      "--panel-opacity",
      String(clampPanelOpacity(themeMode === "paper" ? 0.9 : 0.76, themeMode)),
    );
  }, [themeMode, sceneId]);

  const toggleTheme = () => {
    setThemeMode((current) => (current === "night" ? "paper" : "night"));
  };

  return (
    <div
      className="relative flex min-h-full flex-col"
      data-testid="lantern-shell"
      data-theme={themeMode}
      data-scene={sceneId}
    >
      {/* Background stage (replaced by SceneStage + Option A WebP base plates in Wave 1) */}
      <div
        className="lantern-scene-stage lantern-no-print"
        data-scene={sceneId}
        aria-hidden="true"
      >
        <div className="lantern-scene-glow" />
        <div className="lantern-scene-scrim" />
      </div>

      {/* Slim top bar */}
      <header
        className="lantern-chrome lantern-no-print relative z-20 flex items-center justify-between gap-3 border-b px-4 py-2 sm:px-6"
        data-testid="lantern-topbar"
      >
        <div className="flex min-w-0 items-center gap-3">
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

          <div className="flex items-center gap-2">
            <Flame size={18} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <span className="lantern-brand text-lg tracking-wide">Lantern</span>
          </div>

          <label className="sr-only" htmlFor="lantern-doc-title">
            Document title
          </label>
          <input
            id="lantern-doc-title"
            type="text"
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            aria-label="Document title"
            className="min-w-0 max-w-[14rem] truncate rounded border border-transparent bg-transparent px-2 py-1 text-sm focus:border-[var(--border-strong)] focus:outline-none sm:max-w-xs"
            style={{ color: "var(--text-primary)" }}
          />
          <span
            className="hidden text-xs sm:inline"
            style={{ color: "var(--text-muted)" }}
            data-testid="save-status"
          >
            Ready
          </span>
        </div>

        <nav aria-label="Workspace controls" className="hidden items-center gap-1 md:flex">
          <label className="sr-only" htmlFor="scene-select">
            Scene mood
          </label>
          <div className="flex items-center gap-1.5 rounded px-2 py-1">
            <Palette size={15} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <select
              id="scene-select"
              value={sceneId}
              onChange={(event) => setSceneId(event.target.value as SceneId)}
              data-testid="scene-select"
              className="min-h-[36px] rounded border bg-transparent px-2 py-1 text-xs"
              style={{
                borderColor: "var(--border-soft)",
                color: "var(--text-primary)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              {SCENES.map((scene) => (
                <option key={scene.id} value={scene.id}>
                  {scene.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="lantern-icon-btn"
            onClick={toggleTheme}
            aria-label={themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}
            data-testid="theme-toggle"
          >
            {themeMode === "night" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            aria-label="Version history"
            title="Version history"
          >
            <History size={17} />
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            aria-label="Sound muted"
            title="Sound muted"
          >
            <VolumeX size={17} />
          </button>

          <button
            type="button"
            className="lantern-icon-btn"
            aria-label="Settings"
            title="Settings"
          >
            <SettingsIcon size={17} />
          </button>
        </nav>
      </header>

      {/* Collapsible mobile menu */}
      {mobileMenuOpen && (
        <div
          className="lantern-chrome lantern-no-print relative z-20 flex flex-col gap-3 border-b p-4 md:hidden"
          data-testid="mobile-drawer"
        >
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="mobile-scene-select" className="text-xs" style={{ color: "var(--text-muted)" }}>
              Scene mood
            </label>
            <select
              id="mobile-scene-select"
              value={sceneId}
              onChange={(event) => setSceneId(event.target.value as SceneId)}
              className="min-h-[40px] rounded border px-3 py-1.5 text-sm"
              style={{
                borderColor: "var(--border-soft)",
                color: "var(--text-primary)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              {SCENES.map((scene) => (
                <option key={scene.id} value={scene.id}>
                  {scene.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded border px-4 py-2 text-sm"
            style={{
              borderColor: "var(--border-soft)",
              color: "var(--text-primary)",
            }}
          >
            {themeMode === "night" ? <Sun size={16} /> : <Moon size={16} />}
            <span>{themeMode === "night" ? "Switch to paper theme" : "Switch to night theme"}</span>
          </button>
        </div>
      )}

      {/* Centered writing surface */}
      <main className="relative z-10 flex flex-1 justify-center px-3 py-6 sm:px-6 sm:py-10">
        <section
          aria-label="Writing page"
          className="lantern-panel flex w-full max-w-3xl flex-col rounded-xl p-5 sm:p-8 lg:p-12"
          data-testid="writing-panel"
        >
          <p className="mb-4 text-xs tracking-wide" style={{ color: "var(--text-muted)" }}>
            {activeScene.name} · {activeScene.ambienceLabel}
          </p>
          <label className="sr-only" htmlFor="lantern-editor-surface">
            Document body
          </label>
          <textarea
            id="lantern-editor-surface"
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            placeholder="Begin writing here. The room will stay quiet while you work."
            className="lantern-editor-typography min-h-[52vh] w-full flex-1 resize-none border-none bg-transparent outline-none placeholder:opacity-55"
            style={{ color: "var(--text-primary)" }}
            data-testid="editor-surface"
          />
        </section>
      </main>

      {/* Calm footer */}
      <footer
        className="lantern-chrome lantern-no-print relative z-20 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-xs sm:px-6"
        style={{ color: "var(--text-muted)" }}
        data-testid="lantern-footer"
      >
        <span data-testid="word-count">
          {wordCount} {wordCount === 1 ? "word" : "words"}
        </span>
        <div className="flex items-center gap-2">
          <Timer size={14} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
          <span>25:00 sprint ready</span>
        </div>
      </footer>
    </div>
  );
}
