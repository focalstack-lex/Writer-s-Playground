// =============================================
// RestoreBackupModal.tsx - Preview and confirm merge or replace backup restore
// =============================================
import { useState } from "react";
import { RotateCcw, X } from "@/components/ui/icons";
import type { BackupPayload } from "@/types/lantern";
import type { BackupSummary } from "@/lib/backup";

export interface RestoreBackupModalProps {
  payload: BackupPayload | null;
  summary: BackupSummary | null;
  error: string | null;
  onConfirm: (mode: "merge" | "replace") => Promise<void>;
  onClose: () => void;
}

export function RestoreBackupModal({
  payload,
  summary,
  error,
  onConfirm,
  onClose,
}: RestoreBackupModalProps) {
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [confirmWord, setConfirmWord] = useState("");
  const [busy, setBusy] = useState(false);

  if (!payload && !error) return null;

  const canConfirm =
    Boolean(payload) && !busy && (mode === "merge" || confirmWord.trim() === "REPLACE");

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setBusy(true);
    try {
      await onConfirm(mode);
      setConfirmWord("");
      setMode("merge");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      data-testid="restore-backup-modal"
    >
      <button
        type="button"
        aria-label="Close restore dialog"
        onClick={onClose}
        className="lantern-drawer-backdrop fixed inset-0 cursor-default border-0"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Restore backup"
        className="lantern-chrome relative z-10 w-full max-w-md rounded-xl border p-5 shadow-2xl"
        style={{ borderColor: "var(--border-soft)" }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <RotateCcw size={18} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <h2 className="text-base font-semibold">Restore from backup</h2>
          </div>
          <button type="button" className="lantern-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border-strong)" }}>
            {error}
          </p>
        )}

        {payload && summary && (
          <div className="space-y-4 text-sm">
            <div
              className="rounded-lg border p-3"
              style={{ borderColor: "var(--border-soft)", color: "var(--text-muted)" }}
            >
              <p className="font-medium" style={{ color: "var(--text-primary)" }}>
                Backup from {new Date(summary.exportedAt).toLocaleString()}
              </p>
              <p className="mt-1">
                {summary.docs} documents · {summary.projects} projects · {summary.snapshots} snapshots
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Restore mode
              </legend>
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border p-3" style={{ borderColor: mode === "merge" ? "var(--accent-scene)" : "var(--border-soft)" }}>
                <input
                  type="radio"
                  name="restore-mode"
                  checked={mode === "merge"}
                  onChange={() => setMode("merge")}
                  className="mt-1"
                />
                <span>
                  <strong className="block font-medium">Merge (recommended)</strong>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Keep newer versions by date. Any replaced text is saved as a snapshot first.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border p-3" style={{ borderColor: mode === "replace" ? "var(--accent-scene)" : "var(--border-soft)" }}>
                <input
                  type="radio"
                  name="restore-mode"
                  checked={mode === "replace"}
                  onChange={() => setMode("replace")}
                  className="mt-1"
                />
                <span>
                  <strong className="block font-medium">Replace all local data</strong>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Downloads a backup of your current data first, then replaces everything.
                  </span>
                </span>
              </label>
            </fieldset>

            {mode === "replace" && (
              <div className="space-y-1.5">
                <label htmlFor="restore-confirm-input" className="block text-xs" style={{ color: "var(--text-muted)" }}>
                  Type REPLACE to confirm
                </label>
                <input
                  id="restore-confirm-input"
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border bg-transparent px-3 text-sm"
                  style={{ borderColor: "var(--border-soft)" }}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-lg border px-4 text-sm"
                style={{ borderColor: "var(--border-soft)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => void handleConfirm()}
                className="min-h-[40px] rounded-lg border px-4 text-sm font-medium disabled:opacity-45"
                style={{
                  borderColor: "var(--accent-scene)",
                  color: "var(--text-primary)",
                }}
              >
                {busy ? "Restoring..." : "Restore backup"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
