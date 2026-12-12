// =============================================
// ModeSwitchDialog.tsx - Calm dialog to switch a document's writing mode
// =============================================
import { useEffect, useState } from "react";
import { BookOpen, Check, History, X } from "@/components/ui/icons";
import { WRITING_MODES, getModeConfig } from "@/lib/modes";
import type { WritingMode } from "@/types/lantern";

export interface ModeSwitchDialogProps {
  open: boolean;
  currentMode: WritingMode;
  onConfirm: (nextMode: WritingMode) => Promise<void>;
  onClose: () => void;
}

export function ModeSwitchDialog({
  open,
  currentMode,
  onConfirm,
  onClose,
}: ModeSwitchDialogProps) {
  const [selectedMode, setSelectedMode] = useState<WritingMode>(currentMode);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedMode(currentMode);
      setErrorMessage(null);
    }
  }, [open, currentMode]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, busy, onClose]);

  if (!open) {
    return null;
  }

  const currentConfig = getModeConfig(currentMode);
  const selectedConfig = getModeConfig(selectedMode);
  const canConfirm = !busy && selectedMode !== currentMode;

  const handleConfirm = async (): Promise<void> => {
    if (!canConfirm) {
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      await onConfirm(selectedMode);
      onClose();
    } catch (error) {
      console.error("Failed to switch writing mode:", error);
      setErrorMessage("Could not switch writing mode right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      data-testid="mode-switch-dialog"
    >
      <button
        type="button"
        aria-label="Close mode switch dialog"
        disabled={busy}
        onClick={onClose}
        className="lantern-drawer-backdrop fixed inset-0 cursor-default border-0"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mode-switch-dialog-title"
        className="lantern-chrome relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border p-5 shadow-2xl sm:p-6"
        style={{ borderColor: "var(--border-soft)", color: "var(--text-primary)" }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen
              size={18}
              style={{ color: "var(--accent-scene)" }}
              aria-hidden="true"
            />
            <h2 id="mode-switch-dialog-title" className="text-base font-semibold">
              Switch writing mode
            </h2>
          </div>
          <button
            type="button"
            className="lantern-icon-btn"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-4 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Currently in {currentConfig.label}. Choose a new mode for this document.
        </p>

        <div
          role="radiogroup"
          aria-label="Writing modes"
          className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          {WRITING_MODES.map((modeOption) => {
            const isSelected = selectedMode === modeOption.id;
            const isCurrent = currentMode === modeOption.id;

            return (
              <button
                key={modeOption.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`mode-option-${modeOption.id}`}
                disabled={busy}
                onClick={() => setSelectedMode(modeOption.id)}
                className="flex min-h-[44px] flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors"
                style={{
                  borderColor: isSelected
                    ? "var(--accent-scene)"
                    : "var(--border-soft)",
                  backgroundColor: isSelected
                    ? "var(--bg-surface-hover)"
                    : "transparent",
                }}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{modeOption.label}</span>
                  {isSelected ? (
                    <Check
                      size={15}
                      style={{ color: "var(--accent-scene)" }}
                      aria-hidden="true"
                    />
                  ) : isCurrent ? (
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Current
                    </span>
                  ) : null}
                </span>
                <span
                  className="text-xs leading-snug"
                  style={{ color: "var(--text-muted)" }}
                >
                  {modeOption.description}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="mb-4 flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed"
          style={{
            borderColor: "var(--border-soft)",
            color: "var(--text-muted)",
          }}
        >
          <History
            size={15}
            className="mt-0.5 shrink-0"
            style={{ color: "var(--accent-scene)" }}
            aria-hidden="true"
          />
          <p className="m-0">
            Formatting may shift gently when switching modes. A recovery snapshot is saved
            automatically before the switch so you can return to this version anytime in
            History.
          </p>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="mb-4 rounded-lg border p-3 text-xs"
            style={{
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[44px] w-full rounded-lg border px-4 text-sm sm:min-h-[40px] sm:w-auto"
            style={{ borderColor: "var(--border-soft)", color: "var(--text-primary)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            data-testid="mode-switch-confirm"
            onClick={() => void handleConfirm()}
            className="min-h-[44px] w-full rounded-lg border px-4 text-sm font-medium disabled:opacity-45 sm:min-h-[40px] sm:w-auto"
            style={{
              borderColor: "var(--accent-scene)",
              color: "var(--text-primary)",
            }}
          >
            {busy
              ? "Switching..."
              : selectedMode === currentMode
                ? "Select a new mode"
                : `Switch to ${selectedConfig.label}`}
          </button>
        </div>
      </div>
    </div>
  );
}
