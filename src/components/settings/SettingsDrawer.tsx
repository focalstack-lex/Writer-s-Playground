// =============================================
// SettingsDrawer.tsx - Calm right-hand settings slide-over drawer
// =============================================
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, FileText, Moon, SlidersHorizontal, Sun, Trash2, Upload, X } from "@/components/ui/icons";
import { SCENES, getSceneById } from "@/lib/scenes";
import { PAGE_SIZE_OPTIONS } from "@/lib/pageSizes";
import { useSettings } from "@/stores/useSettings";
import {
  PANEL_OPACITY_FLOORS,
  clampPanelOpacity,
  type EditorFont,
  type PageSizePreset,
  type SceneId,
} from "@/types/lantern";

export interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  onBackupEverything: () => Promise<void>;
  onRestoreBackupFile: (file: File) => void;
  onExportAll: () => Promise<void>;
  onClearAllData: () => Promise<void>;
}

const FONT_OPTIONS: readonly { id: EditorFont; label: string; previewFont: string }[] = [
  { id: "literata", label: "Literata", previewFont: "var(--font-editor-literata)" },
  { id: "atkinson", label: "Atkinson Hyperlegible", previewFont: "var(--font-editor-atkinson)" },
  { id: "courier", label: "Courier Prime", previewFont: "var(--font-editor-courier)" },
];

const THEME_OPTIONS = [
  { id: "night", label: "Night", Icon: Moon },
  { id: "paper", label: "Paper", Icon: Sun },
] as const;

const SPRINT_PRESETS: readonly number[] = [10, 15, 25];
const HEADING_CLS = "text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]";
const CHOICE_ACTIVE = "border-[var(--accent-scene)] bg-[var(--bg-surface-hover)]";
const CHOICE_IDLE = "border-[var(--border-soft)] bg-transparent";
const ACTION_BTN =
  "flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors disabled:opacity-50";
const NUM_INPUT =
  "min-h-[40px] rounded-lg border border-[var(--border-soft)] bg-transparent px-3 text-right text-sm text-[var(--text-primary)]";

function formatBackupTimestamp(timestamp: number | null): string {
  if (!timestamp) return "No backup saved yet.";
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp));
  } catch (error) {
    console.warn("Unable to format backup date with Intl:", error);
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

interface SliderFieldProps {
  id: string;
  label: string;
  valueText: string;
  valueTestId?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
  onChange: (value: number) => void;
}

function SliderField({ id, label, valueText, valueTestId, min, max, step, value, hint, onChange }: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <label htmlFor={id} className="font-medium">{label}</label>
        <span data-testid={valueTestId} className="text-[var(--text-muted)]">{valueText}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full cursor-pointer accent-[var(--accent-scene)]" />
      {hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}

export function SettingsDrawer({ open, onClose, onBackupEverything, onRestoreBackupFile, onExportAll, onClearAllData }: SettingsDrawerProps) {
  const settings = useSettings((state) => state.settings);
  const setThemeMode = useSettings((state) => state.setThemeMode);
  const setSceneId = useSettings((state) => state.setSceneId);
  const updateSettings = useSettings((state) => state.updateSettings);
  const updateStudio = useSettings((state) => state.updateStudio);
  const updateSprint = useSettings((state) => state.updateSprint);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<"backup" | "export" | "clear" | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [clearExpanded, setClearExpanded] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");

  useEffect(() => {
    if (!open) {
      setClearExpanded(false);
      setClearConfirmText("");
      setStatusMessage(null);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeScene = getSceneById(settings.sceneId);
  const opacityFloor = PANEL_OPACITY_FLOORS[settings.themeMode];
  const effectiveOpacity = clampPanelOpacity(settings.panelOpacity, settings.themeMode);
  const canConfirmClear = clearConfirmText === "CLEAR" && busyAction === null;

  const runDataAction = async (
    kind: "backup" | "export" | "clear",
    action: () => Promise<void>,
    successMsg: string,
    errorMsg: string,
    onSuccess?: () => void,
  ) => {
    setBusyAction(kind);
    setStatusMessage(null);
    try {
      await action();
      onSuccess?.();
      setStatusMessage(successMsg);
    } catch (error) {
      console.error(`Settings ${kind} action failed:`, error);
      setStatusMessage(errorMsg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStatusMessage(null);
    onRestoreBackupFile(file);
  };

  return (
    <div className="lantern-no-print fixed inset-0 z-40 flex justify-end">
      <div className="fixed inset-0 bg-[var(--bg-scene-scrim)] backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-drawer-title"
        data-testid="settings-drawer"
        className="relative z-10 flex h-full w-full max-w-full flex-col border-l border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-panel)] sm:max-w-md"
      >
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal size={18} className="text-[var(--accent-scene)]" aria-hidden="true" />
            <h2 id="settings-drawer-title" className="text-base font-semibold">Settings</h2>
          </div>
          <button type="button" className="lantern-icon-btn" onClick={onClose} aria-label="Close settings" data-testid="settings-close">
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-5">
          <section aria-labelledby="settings-appearance-heading" className="space-y-4">
            <h3 id="settings-appearance-heading" className={HEADING_CLS}>Appearance</h3>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Theme</span>
              <div role="group" aria-label="Theme mode" className="grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-soft)] p-1">
                {THEME_OPTIONS.map(({ id, label, Icon }) => {
                  const active = settings.themeMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void setThemeMode(id)}
                      data-testid={`settings-theme-${id}`}
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${active ? CHOICE_ACTIVE : "border-transparent bg-transparent"}`}
                    >
                      <Icon size={15} className={active ? "text-[var(--accent-scene)]" : "text-[var(--text-muted)]"} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="settings-scene-select" className="block text-sm font-medium">Scene</label>
              <select
                id="settings-scene-select"
                value={settings.sceneId}
                onChange={(event) => void setSceneId(event.target.value as SceneId)}
                data-testid="settings-scene-select"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {SCENES.map((scene) => <option key={scene.id} value={scene.id}>{scene.name}</option>)}
              </select>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">{activeScene.moodLine}</p>
            </div>

            <div className="flex items-start justify-between gap-4 pt-1">
              <div className="space-y-0.5">
                <label htmlFor="settings-living-scene" className="block text-sm font-medium">Scene responds to writing</label>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">Subtle glow and room atmosphere shift gently while you write.</p>
              </div>
              <button
                id="settings-living-scene"
                type="button"
                role="switch"
                aria-checked={settings.livingScene}
                onClick={() => void updateSettings({ livingScene: !settings.livingScene })}
                data-testid="settings-living-scene"
                className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                  settings.livingScene ? "border-[var(--accent-scene)] bg-[var(--accent-scene)]" : "border-[var(--border-strong)] bg-[var(--bg-surface-hover)]"
                }`}
              >
                <span className="inline-block h-5 w-5 rounded-full bg-[var(--bg-deep)] transition-transform" style={{ transform: settings.livingScene ? "translateX(22px)" : "translateX(3px)" }} />
              </button>
            </div>
          </section>

          <section aria-labelledby="settings-typography-heading" className="space-y-4 border-t border-[var(--border-soft)] pt-6">
            <h3 id="settings-typography-heading" className={HEADING_CLS}>Typography</h3>

            <div className="space-y-1.5">
              <label htmlFor="settings-page-size" className="block text-sm font-medium">Page size</label>
              <select
                id="settings-page-size"
                value={settings.studio.pageSize}
                onChange={(event) => void updateStudio({ pageSize: event.target.value as PageSizePreset })}
                data-testid="settings-page-size"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({opt.detail})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Font</span>
              <div role="group" aria-label="Editor font" className="grid grid-cols-1 gap-2">
                {FONT_OPTIONS.map((font) => {
                  const active = settings.editorFont === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void updateSettings({ editorFont: font.id })}
                      data-testid={`settings-font-${font.id}`}
                      style={{ fontFamily: font.previewFont }}
                      className={`flex min-h-[42px] items-center justify-between rounded-lg border px-3.5 py-2 text-left text-sm transition-colors ${active ? CHOICE_ACTIVE : CHOICE_IDLE}`}
                    >
                      <span>{font.label}</span>
                      {active && <span className="text-xs text-[var(--accent-scene)]">Active</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <SliderField id="settings-font-size" label="Font size" valueText={`${settings.fontSize}px`} min={14} max={24} step={1} value={settings.fontSize} onChange={(fontSize) => void updateSettings({ fontSize })} />
            <SliderField id="settings-measure" label="Measure" valueText={`${settings.measure}ch`} min={50} max={90} step={1} value={settings.measure} onChange={(measure) => void updateSettings({ measure })} />
            <SliderField id="settings-line-height" label="Line height" valueText={settings.lineHeight.toFixed(2)} min={1.4} max={2.0} step={0.05} value={settings.lineHeight} onChange={(lineHeight) => void updateSettings({ lineHeight })} />
            <SliderField
              id="settings-panel-opacity"
              label="Panel opacity"
              valueText={`${Math.round(effectiveOpacity * 100)}%`}
              valueTestId="settings-opacity-value"
              min={opacityFloor}
              max={1}
              step={0.01}
              value={effectiveOpacity}
              hint={`Minimum ${Math.round(opacityFloor * 100)}% in ${settings.themeMode === "paper" ? "Paper" : "Night"} theme for contrast.`}
              onChange={(panelOpacity) => void updateSettings({ panelOpacity })}
            />
          </section>

          <section aria-labelledby="settings-sprint-heading" className="space-y-4 border-t border-[var(--border-soft)] pt-6">
            <h3 id="settings-sprint-heading" className={HEADING_CLS}>Sprint defaults</h3>

            <div className="space-y-2">
              <span className="block text-sm font-medium">Duration</span>
              <div className="grid grid-cols-3 gap-2">
                {SPRINT_PRESETS.map((minutes) => {
                  const active = settings.sprint.durationMinutes === minutes;
                  return (
                    <button key={minutes} type="button" aria-pressed={active} onClick={() => void updateSprint({ durationMinutes: minutes })} className={`min-h-[40px] rounded-lg border px-3 text-sm font-medium transition-colors ${active ? CHOICE_ACTIVE : CHOICE_IDLE}`}>
                      {minutes} min
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <label htmlFor="settings-sprint-custom" className="text-xs text-[var(--text-muted)]">Custom minutes</label>
                <input
                  id="settings-sprint-custom"
                  type="number"
                  min={1}
                  max={180}
                  value={settings.sprint.durationMinutes}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    if (Number.isFinite(parsed) && parsed >= 1) void updateSprint({ durationMinutes: parsed });
                  }}
                  className={`${NUM_INPUT} w-24`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="settings-sprint-goal" className="text-sm font-medium">Default word goal</label>
              <input
                id="settings-sprint-goal"
                type="number"
                min={1}
                placeholder="Optional"
                value={settings.sprint.goalWords ?? ""}
                onChange={(event) => {
                  const raw = event.target.value.trim();
                  if (!raw) {
                    void updateSprint({ goalWords: null });
                    return;
                  }
                  const parsed = Number(raw);
                  if (Number.isFinite(parsed) && parsed > 0) void updateSprint({ goalWords: Math.round(parsed) });
                }}
                className={`${NUM_INPUT} w-28`}
              />
            </div>
          </section>

          <section aria-labelledby="settings-data-heading" className="space-y-4 border-t border-[var(--border-soft)] pt-6">
            <h3 id="settings-data-heading" className={HEADING_CLS}>Data management</h3>
            <div className="space-y-1 text-xs text-[var(--text-muted)]">
              <p data-testid="settings-last-backup">Last backup: {formatBackupTimestamp(settings.backup.lastBackupAt)}</p>
              <p>Backup files store your writing as plain JSON on your device.</p>
            </div>

            {statusMessage && (
              <p role="status" className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-hover)] px-3 py-2 text-xs">
                {statusMessage}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2">
              <button type="button" disabled={busyAction !== null} onClick={() => void runDataAction("backup", onBackupEverything, "Backup file downloaded.", "Could not create backup. Please try again.")} data-testid="settings-backup-btn" className={`${ACTION_BTN} ${CHOICE_ACTIVE}`}>
                <Download size={16} aria-hidden="true" />
                <span>{busyAction === "backup" ? "Backing up..." : "Back up everything"}</span>
              </button>

              <input ref={fileInputRef} type="file" accept=".lantern,.json" onChange={handleFileChange} className="sr-only" aria-label="Choose backup file to restore" data-testid="settings-restore-input" />
              <button type="button" disabled={busyAction !== null} onClick={() => fileInputRef.current?.click()} data-testid="settings-restore-btn" className={`${ACTION_BTN} ${CHOICE_IDLE}`}>
                <Upload size={16} aria-hidden="true" />
                <span>Restore from backup</span>
              </button>

              <button type="button" disabled={busyAction !== null} onClick={() => void runDataAction("export", onExportAll, "Documents exported.", "Could not export documents. Please try again.")} data-testid="settings-export-all-btn" className={`${ACTION_BTN} ${CHOICE_IDLE}`}>
                <FileText size={16} aria-hidden="true" />
                <span>{busyAction === "export" ? "Exporting..." : "Export all"}</span>
              </button>
            </div>

            <div className="space-y-3 rounded-lg border border-[var(--border-soft)] p-3.5">
              {!clearExpanded ? (
                <button type="button" disabled={busyAction !== null} onClick={() => setClearExpanded(true)} data-testid="settings-clear-reveal" className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] px-3 text-sm transition-colors disabled:opacity-50">
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Clear all local data</span>
                </button>
              ) : (
                <div className="space-y-3" data-testid="settings-clear-confirm-panel">
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    This removes all documents, snapshots, and settings from this browser. Type <strong className="text-[var(--text-primary)]">CLEAR</strong> to confirm.
                  </p>
                  <label className="sr-only" htmlFor="settings-clear-input">Type CLEAR to confirm</label>
                  <input id="settings-clear-input" type="text" value={clearConfirmText} onChange={(event) => setClearConfirmText(event.target.value)} placeholder="Type CLEAR" autoComplete="off" data-testid="settings-clear-input" className="min-h-[40px] w-full rounded-md border border-[var(--border-strong)] bg-transparent px-3 text-sm text-[var(--text-primary)]" />
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" onClick={() => { setClearExpanded(false); setClearConfirmText(""); }} className="min-h-[40px] rounded-md border border-[var(--border-soft)] px-3 text-xs text-[var(--text-muted)]">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!canConfirmClear}
                      onClick={() => void runDataAction("clear", onClearAllData, "All local data has been cleared.", "Could not clear local data. Please try again.", () => { setClearExpanded(false); setClearConfirmText(""); })}
                      data-testid="settings-clear-confirm-btn"
                      className="min-h-[40px] rounded-md border border-[var(--accent-scene)] bg-[var(--bg-surface-hover)] px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busyAction === "clear" ? "Clearing..." : "Confirm clear"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
