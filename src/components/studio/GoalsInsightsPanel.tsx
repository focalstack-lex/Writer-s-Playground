// =============================================
// GoalsInsightsPanel.tsx - Calm right-hand writing goals, daily stats, and check-in panel
// =============================================
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Calendar, Check, ChevronLeft, ChevronRight, Moon, Settings, Sparkles, Target, X,
} from "@/components/ui/icons";
import {
  computeGoalPercent, createEmptyDailyLog, formatShortDateLabel, getFiveDayWindow,
  parseLocalDateKey, shiftDateKey, toLocalDateKey, useGoals,
} from "@/stores/useGoals";
import { useSettings } from "@/stores/useSettings";
import type { SessionMood } from "@/types/lantern";

export interface GoalsInsightsPanelProps {
  open: boolean;
  totalManuscriptWords: number;
  onOpenSettings: () => void;
  onCloseMobile?: () => void;
}

const RING_SIZE = 54;
const RING_STROKE = 4.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const CARD_CLS = "rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3.5";
const LABEL_CLS = "text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]";
const INPUT_CLS =
  "min-h-[40px] w-full rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]";
const TEXT_BTN_CLS =
  "min-h-[40px] rounded-md px-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]";
const MOOD_ACTIVE = "border-[var(--accent-scene)] bg-[var(--bg-surface-hover)] text-[var(--text-primary)]";
const MOOD_IDLE =
  "border-[var(--border-soft)] bg-transparent text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]";

const MOOD_OPTIONS: readonly { id: SessionMood; label: string; Icon: typeof Moon }[] = [
  { id: "calm", label: "Calm", Icon: Moon },
  { id: "focused", label: "Focused", Icon: Target },
  { id: "inspired", label: "Inspired", Icon: Sparkles },
];

function formatSignedWords(count: number): string {
  const safe = Number.isFinite(count) ? Math.round(count) : 0;
  return safe > 0 ? `+${safe.toLocaleString()}` : safe.toLocaleString();
}

function formatTargetDate(dateKey: string | null): string | null {
  if (!dateKey) return null;
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${formatShortDateLabel(dateKey)}, ${parsed.getFullYear()}`;
}

interface GoalRingCardProps {
  title: string;
  percent: number;
  currentWords: number;
  targetLine: string;
  metaLine?: string | null;
}

function GoalRingCard({ title, percent, currentWords, targetLine, metaLine }: GoalRingCardProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clamped / 100);
  const center = RING_SIZE / 2;

  return (
    <section className={CARD_CLS} aria-label={title}>
      <div className="flex items-center gap-3.5">
        <div
          className="relative flex shrink-0 items-center justify-center"
          style={{ width: RING_SIZE, height: RING_SIZE }}
        >
          <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className="-rotate-90" aria-hidden="true">
            <circle cx={center} cy={center} r={RING_RADIUS} fill="none" stroke="var(--border-soft)" strokeWidth={RING_STROKE} />
            <circle
              cx={center} cy={center} r={RING_RADIUS} fill="none" stroke="var(--accent-scene)"
              strokeWidth={RING_STROKE} strokeLinecap="round" strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset} className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <span className="absolute text-xs font-semibold tabular-nums text-[var(--text-primary)]">
            {clamped}%
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className={LABEL_CLS}>{title}</p>
          <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
            {Math.max(0, Math.round(currentWords)).toLocaleString()} Words
          </p>
          <p className="text-xs text-[var(--text-muted)]">{targetLine}</p>
          {metaLine && (
            <p className="flex items-center gap-1 pt-0.5 text-[11px] text-[var(--text-muted)]">
              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{metaLine}</span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function GoalsInsightsPanel({
  open, totalManuscriptWords, onOpenSettings, onCloseMobile,
}: GoalsInsightsPanelProps) {
  const goals = useSettings((state) => state.settings.goals);
  const updateGoals = useSettings((state) => state.updateGoals);
  const logsByDate = useGoals((state) => state.logsByDate);
  const selectedDateKey = useGoals((state) => state.selectedDateKey);
  const loaded = useGoals((state) => state.loaded);
  const loadLogs = useGoals((state) => state.loadLogs);
  const saveCheckIn = useGoals((state) => state.saveCheckIn);
  const selectDate = useGoals((state) => state.selectDate);
  const jumpToToday = useGoals((state) => state.jumpToToday);

  const [editingGoals, setEditingGoals] = useState(false);
  const [manuscriptDraft, setManuscriptDraft] = useState(String(goals.manuscriptTargetWords));
  const [targetDateDraft, setTargetDateDraft] = useState(goals.manuscriptTargetDate ?? "");
  const [dailyDraft, setDailyDraft] = useState(String(goals.dailyTargetWords));

  const selectedLog = logsByDate[selectedDateKey] ?? createEmptyDailyLog(selectedDateKey);
  const [noteDraft, setNoteDraft] = useState(selectedLog.note);
  const [moodDraft, setMoodDraft] = useState<SessionMood | null>(selectedLog.mood);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open && !loaded) void loadLogs();
  }, [open, loaded, loadLogs]);

  useEffect(() => {
    setNoteDraft(selectedLog.note);
    setMoodDraft(selectedLog.mood);
    setSavedNotice(false);
  }, [selectedDateKey, selectedLog.note, selectedLog.mood]);

  useEffect(() => {
    if (!editingGoals) return;
    setManuscriptDraft(String(goals.manuscriptTargetWords));
    setTargetDateDraft(goals.manuscriptTargetDate ?? "");
    setDailyDraft(String(goals.dailyTargetWords));
  }, [editingGoals, goals.manuscriptTargetWords, goals.manuscriptTargetDate, goals.dailyTargetWords]);

  const todayKey = toLocalDateKey();
  const isToday = selectedDateKey === todayKey;
  const todayNetWords = Math.max(0, logsByDate[todayKey]?.netWords ?? 0);
  const safeManuscriptWords = Number.isFinite(totalManuscriptWords)
    ? Math.max(0, Math.round(totalManuscriptWords))
    : 0;

  const fiveDayBars = useMemo(
    () => getFiveDayWindow(logsByDate, selectedDateKey, goals.dailyTargetWords),
    [logsByDate, selectedDateKey, goals.dailyTargetWords],
  );

  const manuscriptPercent = computeGoalPercent(safeManuscriptWords, goals.manuscriptTargetWords);
  const dailyPercent = computeGoalPercent(todayNetWords, goals.dailyTargetWords);
  const formattedTargetDate = formatTargetDate(goals.manuscriptTargetDate);

  if (!open) return null;

  const handleSaveGoals = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedManuscript = Number(manuscriptDraft);
    const parsedDaily = Number(dailyDraft);
    await updateGoals({
      manuscriptTargetWords: Number.isFinite(parsedManuscript)
        ? Math.max(100, Math.round(parsedManuscript))
        : goals.manuscriptTargetWords,
      manuscriptTargetDate: targetDateDraft.trim() ? targetDateDraft.trim() : null,
      dailyTargetWords: Number.isFinite(parsedDaily)
        ? Math.max(50, Math.round(parsedDaily))
        : goals.dailyTargetWords,
    });
    setEditingGoals(false);
  };

  const handleSaveCheckIn = async () => {
    await saveCheckIn(selectedDateKey, noteDraft, moodDraft);
    setSavedNotice(true);
  };

  return (
    <aside
      data-testid="goals-insights-panel"
      aria-label="Goals and insights"
      className="lantern-studio-sidebar lantern-no-print flex h-full w-full flex-col overflow-y-auto border-l border-[var(--border-soft)] bg-[var(--bg-panel)] text-[var(--text-primary)] backdrop-blur-md lg:w-[296px] lg:shrink-0"
    >
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <header className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Goals and insights
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditingGoals((prev) => !prev)}
              aria-expanded={editingGoals}
              className={TEXT_BTN_CLS}
            >
              {editingGoals ? "Done" : "Edit goals"}
            </button>
            <button type="button" onClick={onOpenSettings} aria-label="Open settings" className="lantern-icon-btn">
              <Settings className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            </button>
            {onCloseMobile && (
              <button type="button" onClick={onCloseMobile} aria-label="Close goals panel" className="lantern-icon-btn lg:hidden">
                <X className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {editingGoals && (
          <form onSubmit={handleSaveGoals} className={`${CARD_CLS} space-y-2.5`}>
            <p className={LABEL_CLS}>Writing targets</p>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">Manuscript words</span>
              <input type="number" min={100} step={500} value={manuscriptDraft} onChange={(e) => setManuscriptDraft(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">Target date (optional)</span>
              <input type="date" value={targetDateDraft} onChange={(e) => setTargetDateDraft(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-muted)]">Daily word target</span>
              <input type="number" min={50} step={50} value={dailyDraft} onChange={(e) => setDailyDraft(e.target.value)} className={INPUT_CLS} />
            </label>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingGoals(false)} className="min-h-[40px] rounded-lg border border-[var(--border-soft)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]">
                Cancel
              </button>
              <button type="submit" className="min-h-[40px] rounded-lg border border-[var(--accent-scene)] bg-[var(--bg-surface-hover)] px-3 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-90">
                Save goals
              </button>
            </div>
          </form>
        )}

        <section className="flex items-center justify-between gap-2" aria-label="Date navigation">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => selectDate(shiftDateKey(selectedDateKey, -1))} aria-label="Previous day" className="lantern-icon-btn">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[64px] text-center text-sm font-medium tabular-nums text-[var(--text-primary)]">
              {formatShortDateLabel(selectedDateKey)}
            </span>
            <button type="button" onClick={() => selectDate(shiftDateKey(selectedDateKey, 1))} aria-label="Next day" className="lantern-icon-btn">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button type="button" onClick={jumpToToday} disabled={isToday} className={`${TEXT_BTN_CLS} disabled:cursor-default disabled:opacity-45`}>
            Jump to today
          </button>
        </section>

        <section className={CARD_CLS} aria-label="Daily word stats">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {formatSignedWords(selectedLog.netWords)}
              </p>
              <p className="text-xs text-[var(--text-muted)]">Word count</p>
            </div>
            <div className="border-l border-[var(--border-soft)] pl-3">
              <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                +{selectedLog.wordsAdded.toLocaleString()} -{selectedLog.wordsRemoved.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Added / removed</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2" role="group" aria-label="Five day activity">
            {fiveDayBars.map((day) => {
              const fillPercent = day.progress > 0 ? Math.max(10, Math.round(day.progress * 100)) : 0;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => selectDate(day.dateKey)}
                  aria-pressed={day.isSelected}
                  aria-label={`${day.label}: ${day.netWords} net words`}
                  title={`${day.label}: ${day.netWords} net words`}
                  className="flex flex-col items-center gap-1.5 rounded-md py-1 transition-colors hover:bg-[var(--bg-surface-hover)]"
                >
                  <div className={`flex h-16 w-full items-end overflow-hidden rounded-md border bg-[var(--bg-panel)] p-0.5 transition-colors ${day.isSelected ? "border-[var(--accent-scene)]" : "border-[var(--border-soft)]"}`}>
                    {fillPercent > 0 && (
                      <div className="w-full rounded-sm transition-[height] duration-300" style={{ height: `${fillPercent}%`, backgroundColor: "var(--accent-scene)" }} />
                    )}
                  </div>
                  <span className={`text-[10px] tabular-nums leading-none ${day.isSelected ? "font-semibold text-[var(--accent-scene)]" : "text-[var(--text-muted)]"}`}>
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className={`${CARD_CLS} space-y-2.5`} aria-label="Session check in">
          <p className={LABEL_CLS}>Check in</p>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Session mood">
            {MOOD_OPTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMoodDraft((prev) => (prev === id ? null : id));
                  setSavedNotice(false);
                }}
                aria-pressed={moodDraft === id}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${moodDraft === id ? MOOD_ACTIVE : MOOD_IDLE}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={noteDraft}
            onChange={(event) => {
              setNoteDraft(event.target.value);
              setSavedNotice(false);
            }}
            placeholder="What did you work on today?"
            aria-label="What did you work on today?"
            className="w-full resize-none rounded-lg border border-[var(--border-soft)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              {savedNotice && (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent-scene)]" aria-hidden="true" />
                  <span>Saved</span>
                </>
              )}
            </span>
            <button
              type="button"
              data-testid="checkin-save-btn"
              onClick={() => void handleSaveCheckIn()}
              className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-hover)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-scene)]"
            >
              Save
            </button>
          </div>
        </section>

        <GoalRingCard
          title="Manuscript goal"
          percent={manuscriptPercent}
          currentWords={safeManuscriptWords}
          targetLine={`of ${goals.manuscriptTargetWords.toLocaleString()} target`}
          metaLine={formattedTargetDate ? `Target ${formattedTargetDate}` : null}
        />

        <GoalRingCard
          title="Daily goal"
          percent={dailyPercent}
          currentWords={todayNetWords}
          targetLine={`of ${goals.dailyTargetWords.toLocaleString()} daily target`}
        />
      </div>
    </aside>
  );
}
