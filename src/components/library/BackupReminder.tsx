// =============================================
// BackupReminder.tsx - Calm library-only backup prompt
// =============================================
import { Download } from "@/components/ui/icons";

export interface BackupReminderProps {
  onBackupNow: () => void | Promise<void>;
  onDismiss: () => void;
  busy?: boolean;
}

export function BackupReminder({
  onBackupNow,
  onDismiss,
  busy = false,
}: BackupReminderProps) {
  return (
    <aside
      aria-label="Backup reminder"
      data-testid="backup-reminder"
      className="flex flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-soft)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <Download
          size={16}
          className="mt-0.5 shrink-0 sm:mt-0"
          style={{ color: "var(--accent-scene)" }}
          aria-hidden="true"
        />
        <p className="text-sm leading-snug">
          It has been a while since your last backup. Save one now?
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => void onBackupNow()}
          disabled={busy}
          className="inline-flex min-h-[40px] w-full items-center justify-center rounded-md border px-3.5 py-1.5 text-xs font-semibold sm:w-auto"
          style={{
            borderColor: "var(--accent-scene)",
            color: "var(--accent-scene)",
            backgroundColor: "var(--bg-surface-hover)",
          }}
        >
          {busy ? "Saving..." : "Back up"}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          disabled={busy}
          className="inline-flex min-h-[40px] w-full items-center justify-center rounded-md border px-3.5 py-1.5 text-xs sm:w-auto"
          style={{
            borderColor: "var(--border-soft)",
            color: "var(--text-muted)",
          }}
        >
          Not now
        </button>
      </div>
    </aside>
  );
}
