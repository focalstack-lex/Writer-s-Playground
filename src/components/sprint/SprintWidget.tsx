// =============================================
// SprintWidget.tsx - Compact footer sprint timer with calm upward popover
// =============================================
import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play, RotateCcw, X } from "@/components/ui/icons";
import { useSettings } from "@/stores/useSettings";
import { SPRINT_MINUTES_MAX, SPRINT_MINUTES_MIN, useSprint } from "@/stores/useSprint";

export interface SprintWidgetProps {
  currentWordCount: number;
  onSprintComplete?: () => void;
}

const DURATION_PRESETS = [10, 15, 25] as const;
const TICK_INTERVAL_MS = 500;
const RING_RADIUS = 7.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PRESET_ACTIVE =
  "border-[var(--accent-scene)] bg-[var(--bg-surface-hover)] text-[var(--text-primary)]";
const PRESET_IDLE =
  "border-[var(--border-soft)] bg-transparent text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]";
const NUM_INPUT_CLS =
  "min-h-[40px] rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] px-2.5 text-right text-xs text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY_BTN_CLS =
  "flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border bg-[var(--bg-surface-hover)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:opacity-90";

const STATUS_SUBTITLES = {
  idle: "Set a gentle pace",
  running: "In progress",
  paused: "Paused",
  completed: "Completed",
} as const;

function formatRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function SprintWidget({ currentWordCount, onSprintComplete }: SprintWidgetProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onSprintComplete);
  onCompleteRef.current = onSprintComplete;

  const settingsSprint = useSettings((s) => s.settings.sprint);
  const settingsLoaded = useSettings((s) => s.loaded);
  const updateSprintSettings = useSettings((s) => s.updateSprint);

  const status = useSprint((s) => s.status);
  const durationMinutes = useSprint((s) => s.durationMinutes);
  const goalWords = useSprint((s) => s.goalWords);
  const elapsedMs = useSprint((s) => s.elapsedMs);
  const startWordCount = useSprint((s) => s.startWordCount);
  const visualProgress = useSprint((s) => s.visualProgress);
  const configure = useSprint((s) => s.configure);
  const start = useSprint((s) => s.start);
  const pause = useSprint((s) => s.pause);
  const resume = useSprint((s) => s.resume);
  const reset = useSprint((s) => s.reset);
  const updateWordCount = useSprint((s) => s.updateWordCount);
  const tick = useSprint((s) => s.tick);

  // Sync live editor word count into the sprint store.
  useEffect(() => {
    updateWordCount(currentWordCount);
  }, [currentWordCount, updateWordCount]);

  // Keep idle sprint defaults aligned with persisted settings.
  useEffect(() => {
    if (!settingsLoaded || status !== "idle") return;
    if (
      durationMinutes !== settingsSprint.durationMinutes ||
      goalWords !== settingsSprint.goalWords
    ) {
      configure(settingsSprint.durationMinutes, settingsSprint.goalWords);
    }
  }, [
    settingsLoaded,
    settingsSprint.durationMinutes,
    settingsSprint.goalWords,
    status,
    durationMinutes,
    goalWords,
    configure,
  ]);

  // Drive the 500ms sprint ticker while running or during the 10s hold + 5s ease-out.
  const shouldTick = status === "running" || (status === "completed" && visualProgress > 0);
  useEffect(() => {
    if (!shouldTick) return;
    const intervalId = window.setInterval(() => {
      tick(Date.now(), () => onCompleteRef.current?.());
    }, TICK_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [shouldTick, tick]);

  // Close popover on Escape or outside click.
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  const durationMs = durationMinutes * 60_000;
  const remainingMs = status === "idle" ? durationMs : Math.max(0, durationMs - elapsedMs);
  const timeLabel = formatRemaining(remainingMs);
  const wordsAdded = status === "idle" ? 0 : Math.max(0, currentWordCount - startWordCount);
  const ringProgress = status === "completed" ? 1 : visualProgress;
  const dashOffset = RING_CIRCUMFERENCE * (1 - ringProgress);
  const canEditDuration = status === "idle" || status === "completed";

  const applyDuration = (minutes: number) => {
    const clamped = Math.min(SPRINT_MINUTES_MAX, Math.max(SPRINT_MINUTES_MIN, Math.round(minutes)));
    if (status === "completed") reset();
    configure(clamped, goalWords);
    void updateSprintSettings({ durationMinutes: clamped });
  };

  const applyGoalWords = (rawValue: string) => {
    const parsed = rawValue.trim() === "" ? Number.NaN : Number(rawValue);
    const normalized = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
    configure(durationMinutes, normalized);
    void updateSprintSettings({ goalWords: normalized });
  };

  const toggleSummary =
    goalWords !== null
      ? `Writing sprint: ${timeLabel} remaining, +${wordsAdded} of ${goalWords} words`
      : `Writing sprint: ${timeLabel} remaining`;

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      {open && (
        <div
          role="dialog"
          aria-label="Writing sprint"
          data-testid="sprint-popover"
          className="lantern-chrome absolute right-0 bottom-full z-30 mb-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border p-4 text-left"
          style={{ color: "var(--text-primary)", boxShadow: "var(--shadow-panel)" }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Writing sprint</h2>
              <p className="text-xs text-[var(--text-muted)]">{STATUS_SUBTITLES[status]}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close sprint popover"
              className="lantern-icon-btn"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {status === "completed" && (
            <div
              role="status"
              data-testid="sprint-completed-note"
              className="mb-3 flex items-start gap-2 rounded-lg border border-[var(--accent-scene)] bg-[var(--bg-surface-hover)] p-3 text-xs leading-relaxed text-[var(--text-primary)]"
            >
              <Check size={15} className="mt-0.5 shrink-0 text-[var(--accent-scene)]" aria-hidden="true" />
              <span>Sprint complete. Take a breath or keep writing.</span>
            </div>
          )}

          {/* Duration presets and custom minutes */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[var(--text-muted)]">Duration</span>
            <div className="grid grid-cols-3 gap-2">
              {DURATION_PRESETS.map((minutes) => {
                const active = durationMinutes === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    disabled={!canEditDuration}
                    aria-pressed={active}
                    onClick={() => applyDuration(minutes)}
                    data-testid={`sprint-preset-${minutes}`}
                    className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active ? PRESET_ACTIVE : PRESET_IDLE
                    }`}
                  >
                    {minutes} min
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="sprint-custom-minutes" className="text-xs text-[var(--text-muted)]">
                Custom minutes (1 to 180)
              </label>
              <input
                id="sprint-custom-minutes"
                type="number"
                min={SPRINT_MINUTES_MIN}
                max={SPRINT_MINUTES_MAX}
                disabled={!canEditDuration}
                value={durationMinutes}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (Number.isFinite(parsed) && parsed >= SPRINT_MINUTES_MIN) {
                    applyDuration(parsed);
                  }
                }}
                data-testid="sprint-custom-minutes"
                className={`${NUM_INPUT_CLS} w-20`}
              />
            </div>
          </div>

          {/* Optional word goal */}
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-3">
            <label htmlFor="sprint-word-goal" className="text-xs text-[var(--text-muted)]">
              Word goal (optional)
            </label>
            <input
              id="sprint-word-goal"
              type="number"
              min={1}
              step={50}
              placeholder="None"
              value={goalWords ?? ""}
              onChange={(event) => applyGoalWords(event.target.value)}
              data-testid="sprint-word-goal"
              className={`${NUM_INPUT_CLS} w-24`}
            />
          </div>

          {status !== "idle" && (
            <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] px-3 py-2 text-xs">
              <span className="font-mono text-sm font-medium text-[var(--text-primary)]">
                {timeLabel}
              </span>
              <span className="text-[var(--text-muted)]">
                {goalWords !== null
                  ? `+${wordsAdded} / ${goalWords} words`
                  : `+${wordsAdded} ${wordsAdded === 1 ? "word" : "words"}`}
              </span>
            </div>
          )}

          {/* Sprint action buttons (40px+ touch targets) */}
          <div className="mt-4 flex items-center gap-2">
            {(status === "idle" || status === "completed") && (
              <button
                type="button"
                onClick={() => start(currentWordCount)}
                data-testid="sprint-start-btn"
                className={`${PRIMARY_BTN_CLS} border-[var(--accent-scene)]`}
              >
                <Play size={15} className="text-[var(--accent-scene)]" aria-hidden="true" />
                <span>{status === "completed" ? "Start another" : "Start sprint"}</span>
              </button>
            )}

            {status === "running" && (
              <button
                type="button"
                onClick={() => pause()}
                data-testid="sprint-pause-btn"
                className={`${PRIMARY_BTN_CLS} border-[var(--border-strong)]`}
              >
                <Pause size={15} className="text-[var(--accent-scene)]" aria-hidden="true" />
                <span>Pause</span>
              </button>
            )}

            {status === "paused" && (
              <button
                type="button"
                onClick={() => resume()}
                data-testid="sprint-resume-btn"
                className={`${PRIMARY_BTN_CLS} border-[var(--accent-scene)]`}
              >
                <Play size={15} className="text-[var(--accent-scene)]" aria-hidden="true" />
                <span>Resume</span>
              </button>
            )}

            {status !== "idle" && (
              <button
                type="button"
                onClick={reset}
                data-testid="sprint-reset-btn"
                aria-label="Reset sprint"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-soft)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact footer toggle button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={toggleSummary}
        data-testid="sprint-widget-toggle"
        className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-transparent px-2.5 py-1 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-soft)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
      >
        <svg width={18} height={18} viewBox="0 0 20 20" className="shrink-0" aria-hidden="true">
          <circle
            cx={10}
            cy={10}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth={2.2}
          />
          <circle
            cx={10}
            cy={10}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--accent-scene)"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 10 10)"
          />
        </svg>
        <span className="font-mono tabular-nums text-[var(--text-primary)]">{timeLabel}</span>
        {goalWords !== null && (
          <span className="hidden text-[var(--text-muted)] sm:inline">
            +{wordsAdded} / {goalWords} words
          </span>
        )}
      </button>
    </div>
  );
}
