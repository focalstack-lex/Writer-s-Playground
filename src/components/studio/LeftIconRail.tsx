// =============================================
// LeftIconRail.tsx - Slim 52px desktop left studio icon rail
// =============================================
import type { CSSProperties } from "react";
import {
  BookOpen,
  FileText,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from "@/components/ui/icons";
import type { ThemeMode } from "@/types/lantern";

export interface LeftIconRailProps {
  binderOpen: boolean;
  view: "editor" | "library";
  themeMode: ThemeMode;
  soundActive: boolean;
  trashedCount: number;
  onToggleBinder: () => void;
  onOpenLibrary: () => void;
  onOpenScenePicker: () => void;
  onToggleSound: () => void;
  onAddChapter: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
}

function getRailButtonStyle(active: boolean): CSSProperties {
  if (!active) {
    return { color: "var(--text-muted)" };
  }
  return {
    color: "var(--accent-scene)",
    backgroundColor: "color-mix(in srgb, var(--accent-scene) 14%, transparent)",
    borderColor: "color-mix(in srgb, var(--accent-scene) 36%, transparent)",
  };
}

export function LeftIconRail({
  binderOpen,
  view,
  themeMode,
  soundActive,
  trashedCount,
  onToggleBinder,
  onOpenLibrary,
  onOpenScenePicker,
  onToggleSound,
  onAddChapter,
  onToggleTheme,
  onOpenSearch,
}: LeftIconRailProps) {
  const binderActive = binderOpen && view === "editor";
  const libraryActive = view === "library";
  const trashLabel =
    trashedCount > 0
      ? `Trash (${trashedCount} ${trashedCount === 1 ? "item" : "items"})`
      : "Trash";
  const themeLabel =
    themeMode === "night" ? "Switch to Paper theme" : "Switch to Night theme";

  return (
    <nav
      data-testid="left-icon-rail"
      aria-label="Studio navigation"
      className="lantern-no-print lantern-chrome lantern-studio-rail hidden h-full w-[52px] shrink-0 flex-col items-center justify-between border-r py-2.5 lg:flex"
      style={{
        borderColor: "var(--border-soft)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleBinder}
          aria-pressed={binderOpen}
          aria-label={binderOpen ? "Hide manuscript binder" : "Show manuscript binder"}
          title="Manuscript binder"
          className="lantern-icon-btn"
          style={getRailButtonStyle(binderActive)}
        >
          <BookOpen size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenLibrary}
          aria-current={libraryActive ? "page" : undefined}
          aria-label="Open library"
          title="Library"
          className="lantern-icon-btn"
          style={getRailButtonStyle(libraryActive)}
        >
          <FileText size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenScenePicker}
          aria-label="Choose scene mood"
          title="Scene mood"
          className="lantern-icon-btn"
          style={{ color: "var(--accent-scene)" }}
        >
          <Palette size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundActive}
          aria-label={soundActive ? "Sound mixer (active)" : "Sound mixer (muted)"}
          title="Sound mixer"
          className="lantern-icon-btn"
          style={getRailButtonStyle(soundActive)}
        >
          {soundActive ? (
            <Volume2 size={18} aria-hidden="true" />
          ) : (
            <VolumeX size={18} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onAddChapter}
          aria-label="Add chapter"
          title="Add chapter"
          className="lantern-icon-btn"
          style={{ color: "var(--text-muted)" }}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenLibrary}
          aria-label={trashLabel}
          title={trashLabel}
          className="lantern-icon-btn"
          style={{
            color: trashedCount > 0 ? "var(--text-primary)" : "var(--text-muted)",
          }}
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className="lantern-icon-btn"
          style={{ color: "var(--text-muted)" }}
        >
          {themeMode === "night" ? (
            <Sun size={18} aria-hidden="true" />
          ) : (
            <Moon size={18} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search manuscript"
          title="Search manuscript"
          className="lantern-icon-btn"
          style={{ color: "var(--text-muted)" }}
        >
          <Search size={18} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
