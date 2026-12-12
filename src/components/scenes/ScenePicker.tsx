// =============================================
// ScenePicker.tsx - Slide-over scene selector drawer (zero floating pills)
// =============================================
import { useEffect } from "react";
import { Check, Palette, X } from "@/components/ui/icons";
import { SCENES } from "@/lib/scenes";
import type { SceneId, ThemeMode } from "@/types/lantern";
import { SceneStage } from "./SceneStage";

export interface ScenePickerProps {
  open: boolean;
  activeSceneId: SceneId;
  themeMode: ThemeMode;
  onSelect: (id: SceneId) => void;
  onClose: () => void;
}

export function ScenePicker({
  open,
  activeSceneId,
  themeMode,
  onSelect,
  onClose,
}: ScenePickerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" data-testid="scene-picker-backdrop">
      {/* Clickable dim backdrop */}
      <button
        type="button"
        aria-label="Close scene picker"
        onClick={onClose}
        className="lantern-drawer-backdrop fixed inset-0 cursor-default border-0"
      />

      {/* Slide-over drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Choose a scene"
        data-testid="scene-picker"
        className="lantern-chrome relative z-10 flex h-full w-full max-w-md flex-col border-l sm:max-w-lg"
      >
        <header
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="flex items-center gap-2.5">
            <Palette size={18} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Scenes
              </h2>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Pick a quiet room for this session.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scene picker"
            className="lantern-icon-btn"
            data-testid="scene-picker-close"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SCENES.map((scene) => {
              const isActive = scene.id === activeSceneId;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSelect(scene.id)}
                  aria-pressed={isActive}
                  data-testid={`scene-card-${scene.id}`}
                  className="lantern-scene-card group flex min-h-[44px] w-full flex-col overflow-hidden rounded-lg border text-left transition-colors"
                  style={{
                    borderColor: isActive ? "var(--accent-scene)" : "var(--border-soft)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  {/* Clean 16:9 pixel artwork frame with zero overlaid badges or text */}
                  <div className="relative aspect-video w-full overflow-hidden">
                    <SceneStage
                      sceneId={scene.id}
                      size="thumb"
                      themeMode={themeMode}
                      livingEnabled={false}
                    />
                  </div>

                  {/* Scene title, mood line, and ambience in clean typography below the artwork */}
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-sm font-semibold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {scene.name}
                      </span>
                      {isActive && (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-medium"
                          style={{ color: "var(--accent-scene)" }}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {scene.moodLine}
                    </p>
                    <p
                      className="mt-auto pt-1 text-[11px] tracking-wide"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {scene.ambienceLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
