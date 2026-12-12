// =============================================
// TrashView.tsx - Soft-deleted documents with restore and confirmed purge
// =============================================
import { useState } from "react";
import { ArrowLeft, RotateCcw, Trash2 } from "@/components/ui/icons";
import type { Doc } from "@/types/lantern";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const RETENTION_DAYS = 30;

export interface TrashViewProps {
  docs: Doc[];
  onRestore: (id: string) => void | Promise<void>;
  onPermanentDelete: (id: string) => void | Promise<void>;
  onBack?: () => void;
}

function formatDaysRemaining(deletedAt: number | null, now: number): string {
  if (deletedAt === null) return `${RETENTION_DAYS} days left`;
  const expiresAt = deletedAt + RETENTION_DAYS * ONE_DAY_MS;
  const remainingDays = Math.max(0, Math.ceil((expiresAt - now) / ONE_DAY_MS));
  if (remainingDays === 0) return "Removes today";
  if (remainingDays === 1) return "1 day left";
  return `${remainingDays} days left`;
}

export function TrashView({
  docs,
  onRestore,
  onPermanentDelete,
  onBack,
}: TrashViewProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const now = Date.now();

  return (
    <section
      aria-label="Trash"
      data-testid="trash-view"
      className="flex flex-col gap-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="lantern-icon-btn"
              aria-label="Back to library"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <h2 className="text-lg font-semibold">Trash</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Deleted documents remain here for 30 days before automatic removal.
            </p>
          </div>
        </div>
      </header>

      {docs.length === 0 ? (
        <div
          className="rounded-lg border px-5 py-8 text-center text-sm"
          style={{
            borderColor: "var(--border-soft)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-muted)",
          }}
        >
          Trash is empty. Deleted documents stay here for 30 days before they are removed.
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {docs.map((doc) => {
            const isConfirming = confirmingId === doc.id;
            return (
              <li
                key={doc.id}
                className="flex flex-col justify-between gap-3 rounded-lg border px-4 py-3.5 sm:flex-row sm:items-center"
                style={{
                  borderColor: "var(--border-soft)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{doc.title || "Untitled"}</p>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                    {doc.mode} · {doc.wordCount}{" "}
                    {doc.wordCount === 1 ? "word" : "words"} ·{" "}
                    {formatDaysRemaining(doc.deletedAt, now)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isConfirming ? (
                    <>
                      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                        Delete forever?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(null);
                          void onPermanentDelete(doc.id);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
                        style={{
                          borderColor: "var(--border-strong)",
                          color: "var(--text-primary)",
                          backgroundColor: "var(--bg-surface-hover)",
                        }}
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="inline-flex min-h-[40px] items-center rounded-md border px-3 py-1.5 text-xs"
                        style={{
                          borderColor: "var(--border-soft)",
                          color: "var(--text-muted)",
                        }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void onRestore(doc.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                        style={{
                          borderColor: "var(--accent-scene)",
                          color: "var(--accent-scene)",
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(doc.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs"
                        style={{
                          borderColor: "var(--border-soft)",
                          color: "var(--text-muted)",
                        }}
                      >
                        <Trash2 size={14} />
                        <span>Delete permanently</span>
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
