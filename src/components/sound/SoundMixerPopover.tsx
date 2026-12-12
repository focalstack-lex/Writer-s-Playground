// =============================================
// SoundMixerPopover.tsx - Calm accessible sound mixer and typing pack popover
// =============================================
import { useEffect } from "react";
import {
  Check,
  Keyboard,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "@/components/ui/icons";
import { getSceneById } from "@/lib/scenes";
import { TYPING_PACKS } from "@/lib/sound";
import { useSettings } from "@/stores/useSettings";
import { useSound } from "@/stores/useSound";
import type { SceneId, TypingPackId } from "@/types/lantern";

export interface SoundMixerPopoverProps {
  open: boolean;
  onClose: () => void;
  sceneId: SceneId;
}

const CHOICE_ACTIVE = "border-[var(--accent-scene)] bg-[var(--bg-surface-hover)]";
const CHOICE_IDLE = "border-[var(--border-soft)] bg-transparent hover:bg-[var(--bg-surface-hover)]";

export function SoundMixerPopover({ open, onClose, sceneId }: SoundMixerPopoverProps) {
  const sound = useSettings((s) => s.settings.sound);
  const unlocked = useSound((s) => s.unlocked);
  const toggleMute = useSound((s) => s.toggleMute);
  const setTypingPack = useSound((s) => s.setTypingPack);
  const setKeyVolume = useSound((s) => s.setKeyVolume);
  const setAmbienceVolume = useSound((s) => s.setAmbienceVolume);
  const syncScene = useSound((s) => s.syncScene);
  const playKey = useSound((s) => s.playKey);

  useEffect(() => {
    if (!open) return;
    syncScene(sceneId);
  }, [open, sceneId, syncScene]);

  useEffect(() => {
    if (!open) return;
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

  const scene = getSceneById(sceneId);
  const isEffectivelyMuted = sound.masterMuted || !unlocked;
  const keyPercent = Math.round(sound.keyVolume * 100);
  const ambiencePercent = Math.round(sound.ambienceVolume * 100);

  const statusLine = !unlocked
    ? "Muted until your first tap."
    : sound.masterMuted
      ? "All channels muted."
      : "Keys and room ambience active.";

  const masterActionLabel = !unlocked
    ? "Turn on sound"
    : sound.masterMuted
      ? "Unmute sound"
      : "Mute sound";

  const handleSelectPack = (packId: TypingPackId) => {
    setTypingPack(packId);
    if (unlocked && !sound.masterMuted && sound.keyVolume > 0) {
      playKey({ key: "a" });
    }
  };

  return (
    <>
      <div
        className="lantern-no-print fixed inset-0 z-30"
        aria-hidden="true"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="sound-mixer-heading"
        data-testid="sound-mixer-popover"
        className="lantern-chrome lantern-no-print fixed left-3 right-3 top-16 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-xl border p-4 shadow-xl sm:left-auto sm:right-6 sm:w-80"
        style={{ borderColor: "var(--border-soft)", color: "var(--text-primary)" }}
      >
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              size={16}
              style={{ color: "var(--accent-scene)" }}
              aria-hidden="true"
            />
            <h2 id="sound-mixer-heading" className="text-sm font-semibold tracking-wide">
              Sound mixer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sound mixer"
            data-testid="sound-mixer-close"
            className="lantern-icon-btn"
          >
            <X size={16} />
          </button>
        </div>

        {/* Master mute and browser audio gesture unlock */}
        <div
          className="space-y-2 border-t py-3"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <button
            type="button"
            onClick={() => toggleMute(sceneId)}
            aria-pressed={!isEffectivelyMuted}
            data-testid="sound-master-toggle"
            className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
              isEffectivelyMuted ? CHOICE_IDLE : CHOICE_ACTIVE
            }`}
          >
            <span className="flex items-center gap-2.5">
              {isEffectivelyMuted ? (
                <VolumeX size={17} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
              ) : (
                <Volume2 size={17} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
              )}
              <span>{masterActionLabel}</span>
            </span>
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              {isEffectivelyMuted ? "Off" : "On"}
            </span>
          </button>
          <p
            className="text-xs leading-relaxed"
            style={{ color: "var(--text-muted)" }}
            data-testid="sound-status-text"
          >
            {statusLine}
          </p>
        </div>

        {/* Volume sliders: Keys and Ambience (Music channel intentionally hidden in v1 per spec section 8) */}
        <div
          className="space-y-4 border-t py-3.5"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="sound-keys-slider" className="font-medium">
                Keys
              </label>
              <span
                className="text-xs tabular-nums"
                style={{ color: "var(--text-muted)" }}
                data-testid="sound-keys-value"
              >
                {keyPercent}%
              </span>
            </div>
            <input
              id="sound-keys-slider"
              data-testid="sound-keys-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={keyPercent}
              onChange={(event) => setKeyVolume(Number(event.target.value) / 100)}
              className="w-full cursor-pointer accent-[var(--accent-scene)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="sound-ambience-slider" className="font-medium">
                Ambience
              </label>
              <span
                className="text-xs tabular-nums"
                style={{ color: "var(--text-muted)" }}
                data-testid="sound-ambience-value"
              >
                {ambiencePercent}%
              </span>
            </div>
            <input
              id="sound-ambience-slider"
              data-testid="sound-ambience-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={ambiencePercent}
              onChange={(event) => setAmbienceVolume(Number(event.target.value) / 100)}
              className="w-full cursor-pointer accent-[var(--accent-scene)]"
            />
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {scene.name}: {scene.ambienceLabel}
            </p>
          </div>
        </div>

        {/* Typing pack selector */}
        <div
          className="space-y-2 border-t pt-3.5"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="flex items-center gap-2">
            <Keyboard size={14} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            <span
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Typing pack
            </span>
          </div>
          <div role="group" aria-label="Typing pack" className="space-y-1.5">
            {TYPING_PACKS.map((pack) => {
              const active = sound.typingPack === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`sound-pack-${pack.id}`}
                  onClick={() => handleSelectPack(pack.id)}
                  className={`flex min-h-[44px] w-full items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                    active ? CHOICE_ACTIVE : CHOICE_IDLE
                  }`}
                >
                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-sm font-medium">{pack.label}</span>
                    <span
                      className="block text-xs leading-snug"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {pack.description}
                    </span>
                  </span>
                  {active && (
                    <Check
                      size={15}
                      className="mt-0.5 shrink-0"
                      style={{ color: "var(--accent-scene)" }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
