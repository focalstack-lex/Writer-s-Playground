// =============================================
// RightIconRail.tsx - Slim 52px desktop right studio tool rail
// =============================================
import type { CSSProperties } from "react";
import {
  Download,
  History,
  Maximize2,
  Minimize2,
  Replace,
  Settings,
  Target,
  Type,
} from "@/components/ui/icons";

export interface RightIconRailProps {
  goalsOpen: boolean;
  focusMode: boolean;
  toolbarVisible: boolean;
  findOpen: boolean;
  inEditor: boolean;
  onToggleGoals: () => void;
  onToggleFocusMode: () => void;
  onToggleToolbar: () => void;
  onToggleFind: () => void;
  onOpenHistory: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

function getRailButtonStyle(active: boolean, disabled = false): CSSProperties {
  if (disabled) {
    return {
      color: "var(--text-muted)",
      opacity: 0.38,
      cursor: "not-allowed",
    };
  }
  if (!active) {
    return { color: "var(--text-muted)" };
  }
  return {
    color: "var(--accent-scene)",
    backgroundColor: "color-mix(in srgb, var(--accent-scene) 14%, transparent)",
    borderColor: "color-mix(in srgb, var(--accent-scene) 36%, transparent)",
  };
}

export function RightIconRail({
  goalsOpen,
  focusMode,
  toolbarVisible,
  findOpen,
  inEditor,
  onToggleGoals,
  onToggleFocusMode,
  onToggleToolbar,
  onToggleFind,
  onOpenHistory,
  onOpenExport,
  onOpenSettings,
}: RightIconRailProps) {
  return (
    <nav
      data-testid="right-icon-rail"
      aria-label="Studio tools"
      className="lantern-no-print lantern-chrome lantern-studio-rail hidden h-full w-[52px] shrink-0 flex-col items-center justify-between border-l py-2.5 lg:flex"
      style={{
        borderColor: "var(--border-soft)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleGoals}
          aria-pressed={goalsOpen}
          aria-label={goalsOpen ? "Hide goals and insights" : "Show goals and insights"}
          title="Goals and insights"
          className="lantern-icon-btn"
          style={getRailButtonStyle(goalsOpen)}
        >
          <Target size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="focus-mode-toggle"
          onClick={onToggleFocusMode}
          aria-pressed={focusMode}
          aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
          title={focusMode ? "Exit focus mode" : "Focus mode"}
          className="lantern-icon-btn"
          style={getRailButtonStyle(focusMode)}
        >
          {focusMode ? (
            <Minimize2 size={18} aria-hidden="true" />
          ) : (
            <Maximize2 size={18} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          data-testid="toolbar-toggle"
          disabled={!inEditor}
          onClick={onToggleToolbar}
          aria-pressed={inEditor && toolbarVisible}
          aria-label={toolbarVisible ? "Hide formatting toolbar" : "Show formatting toolbar"}
          title="Formatting toolbar"
          className="lantern-icon-btn"
          style={getRailButtonStyle(inEditor && toolbarVisible, !inEditor)}
        >
          <Type size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="find-toggle"
          disabled={!inEditor}
          onClick={onToggleFind}
          aria-pressed={inEditor && findOpen}
          aria-label={findOpen ? "Close find and replace" : "Find and replace"}
          title="Find and replace"
          className="lantern-icon-btn"
          style={getRailButtonStyle(inEditor && findOpen, !inEditor)}
        >
          <Replace size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="rail-history-toggle"
          disabled={!inEditor}
          onClick={onOpenHistory}
          aria-label="Version history"
          title="Version history"
          className="lantern-icon-btn"
          style={getRailButtonStyle(false, !inEditor)}
        >
          <History size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          disabled={!inEditor}
          onClick={onOpenExport}
          aria-label="Export or print document"
          title="Export and print"
          className="lantern-icon-btn"
          style={getRailButtonStyle(false, !inEditor)}
        >
          <Download size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="rail-settings-toggle"
          onClick={onOpenSettings}
          aria-label="Settings"
          title="Settings"
          className="lantern-icon-btn"
          style={getRailButtonStyle(false)}
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
