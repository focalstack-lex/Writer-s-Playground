// =============================================
// OnboardingCard.tsx - Calm skippable 3-step first-run welcome card
// =============================================
import { useEffect, useState } from "react";
import { Check, Flame, Keyboard, Palette, X } from "@/components/ui/icons";
import { SCENES, getSceneById } from "@/lib/scenes";
import { useSettings } from "@/stores/useSettings";
import type { TypingPackId } from "@/types/lantern";

export interface OnboardingCardProps {
  open: boolean;
  onBegin: () => void;
  onSkip: () => void;
}

interface TypingPackOption {
  id: TypingPackId;
  label: string;
  description: string;
}

const TYPING_PACK_OPTIONS: readonly TypingPackOption[] = [
  { id: "mechanical", label: "Mechanical", description: "Crisp clack, distinct Enter" },
  { id: "soft-laptop", label: "Soft Laptop", description: "Muted, low keystrokes" },
  { id: "typewriter", label: "Typewriter", description: "Heavy keys, carriage ding" },
  { id: "quill", label: "Quill", description: "Scratchy, dry nib on paper" },
  { id: "pencil", label: "Pencil", description: "Soft graphite on paper" },
];

type OnboardingStep = 1 | 2 | 3;

export function OnboardingCard({ open, onBegin, onSkip }: OnboardingCardProps) {
  const settings = useSettings((state) => state.settings);
  const setSceneId = useSettings((state) => state.setSceneId);
  const updateSound = useSettings((state) => state.updateSound);

  const [step, setStep] = useState<OnboardingStep>(1);

  useEffect(() => {
    if (!open) {
      setStep(1);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSkip();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onSkip]);

  if (!open) return null;

  const selectedScene = getSceneById(settings.sceneId);
  const selectedPack =
    TYPING_PACK_OPTIONS.find((pack) => pack.id === settings.sound.typingPack) ??
    TYPING_PACK_OPTIONS[0]!;

  return (
    <section
      aria-label="Welcome to Lantern"
      data-testid="onboarding-card"
      className="lantern-no-print fixed inset-x-3 bottom-4 z-30 mx-auto w-auto max-w-lg rounded-xl border p-5 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-full"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-strong)",
        color: "var(--text-primary)",
        boxShadow: "var(--shadow-panel)",
      }}
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Flame size={16} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <h2 className="lantern-brand text-base tracking-wide">Welcome to Lantern</h2>
          </div>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Step {step} of 3
          </p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          aria-label="Dismiss welcome card"
          data-testid="onboarding-close"
          className="lantern-icon-btn -mt-1 -mr-1"
        >
          <X size={16} />
        </button>
      </header>

      {step === 1 && (
        <div className="space-y-3" data-testid="onboarding-step-1">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Palette size={15} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <span>Pick a scene</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Choose a quiet room for your writing. You can switch anytime.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SCENES.map((scene) => {
              const active = settings.sceneId === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void setSceneId(scene.id)}
                  data-testid={`onboarding-scene-${scene.id}`}
                  className="flex min-h-[56px] flex-col items-start justify-between rounded-lg border px-3 py-2 text-left transition-colors"
                  style={{
                    borderColor: active ? "var(--accent-scene)" : "var(--border-soft)",
                    backgroundColor: active ? "var(--bg-surface-hover)" : "transparent",
                    color: "var(--text-primary)",
                  }}
                >
                  <span className="flex w-full items-center justify-between gap-1 text-xs font-medium">
                    <span className="truncate">{scene.name}</span>
                    {active && (
                      <Check
                        size={13}
                        style={{ color: "var(--accent-scene)" }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span
                    className="mt-1 line-clamp-1 text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {scene.ambienceLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3" data-testid="onboarding-step-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Keyboard size={15} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <span>Pick a typing sound</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Sound stays muted until you begin, and one click mutes everything.
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {TYPING_PACK_OPTIONS.map((pack) => {
              const active = settings.sound.typingPack === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void updateSound({ typingPack: pack.id })}
                  data-testid={`onboarding-pack-${pack.id}`}
                  className="flex min-h-[48px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors"
                  style={{
                    borderColor: active ? "var(--accent-scene)" : "var(--border-soft)",
                    backgroundColor: active ? "var(--bg-surface-hover)" : "transparent",
                    color: "var(--text-primary)",
                  }}
                >
                  <span className="flex w-full items-center justify-between gap-1 text-xs font-medium">
                    <span>{pack.label}</span>
                    {active && (
                      <Check
                        size={13}
                        style={{ color: "var(--accent-scene)" }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {pack.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3" data-testid="onboarding-step-3">
          <p className="text-sm font-medium">Your room is ready.</p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            {selectedScene.name} with {selectedPack.label} keys. Your words stay on this device and
            autosave as you type.
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Select Begin to unlock room sound and start writing.
          </p>
        </div>
      )}

      <footer
        className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
        style={{ borderColor: "var(--border-soft)" }}
      >
        <button
          type="button"
          onClick={onSkip}
          data-testid="onboarding-skip"
          className="min-h-[40px] rounded-md px-2.5 text-xs transition-colors"
          style={{ color: "var(--text-muted)" }}
        >
          Skip
        </button>

        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((current) => (current === 3 ? 2 : 1))}
              data-testid="onboarding-back"
              className="min-h-[40px] rounded-lg border px-3.5 text-xs font-medium"
              style={{
                borderColor: "var(--border-soft)",
                color: "var(--text-primary)",
              }}
            >
              Back
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((current) => (current === 1 ? 2 : 3))}
              data-testid="onboarding-next"
              className="min-h-[40px] rounded-lg border px-4 text-xs font-medium"
              style={{
                borderColor: "var(--accent-scene)",
                backgroundColor: "var(--bg-surface-hover)",
                color: "var(--text-primary)",
              }}
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={onBegin}
              data-testid="onboarding-begin"
              className="min-h-[44px] rounded-lg border px-5 text-sm font-semibold"
              style={{
                borderColor: "var(--accent-scene)",
                backgroundColor: "var(--bg-surface-hover)",
                color: "var(--text-primary)",
              }}
            >
              Begin
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}
