// =============================================
// VersionHistoryDrawer.tsx - Browse, preview, copy, and restore document snapshots
// =============================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Clock, Copy, History, RotateCcw, X } from "@/components/ui/icons";
import { extractPlainText } from "@/lib/export";
import { getSnapshotsForDoc } from "@/lib/snapshots";
import { getStorageAdapter } from "@/lib/storage";
import { useDocuments } from "@/stores/useDocuments";
import type { Doc, Snapshot, SnapshotReason } from "@/types/lantern";

export interface VersionHistoryDrawerProps {
  open: boolean;
  docId: string | null;
  onClose: () => void;
  onRestored: (doc: Doc) => void;
}

interface SnapshotGroup {
  label: string;
  items: Array<{
    snapshot: Snapshot;
    delta: number | null;
  }>;
}

function getDayGroupLabel(timestamp: number, now: Date): string {
  const date = new Date(timestamp);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfItem = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  if (startOfItem >= startOfToday) return "Today";
  if (startOfItem >= startOfYesterday) return "Yesterday";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatReasonLabel(reason: SnapshotReason): string | null {
  switch (reason) {
    case "before-restore":
      return "Saved before restore";
    case "before-mode-change":
      return "Saved before mode change";
    case "before-backup-restore":
      return "Saved during backup restore";
    case "editor-close":
      return "Saved on close";
    case "interval":
    default:
      return null;
  }
}

function formatWordDelta(delta: number | null): string {
  if (delta === null) return "initial";
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `${delta}`;
  return "no change";
}

export function VersionHistoryDrawer({
  open,
  docId,
  onClose,
  onRestored,
}: VersionHistoryDrawerProps) {
  const restoreFromSnapshot = useDocuments((state) => state.restoreFromSnapshot);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshSnapshots = useCallback(async (targetDocId: string) => {
    setLoading(true);
    try {
      const list = await getSnapshotsForDoc(targetDocId);
      setSnapshots(list);
      setSelectedId((prev) =>
        prev && list.some((item) => item.id === prev) ? prev : (list[0]?.id ?? null),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !docId) {
      setStatusMessage(null);
      setCopied(false);
      return;
    }
    void refreshSnapshots(docId);
  }, [open, docId, refreshSnapshots]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const groups = useMemo<SnapshotGroup[]>(() => {
    const now = new Date();
    const map = new Map<string, SnapshotGroup["items"]>();

    snapshots.forEach((snapshot, index) => {
      const olderSnapshot = snapshots[index + 1];
      const delta = olderSnapshot ? snapshot.wordCount - olderSnapshot.wordCount : null;
      const label = getDayGroupLabel(snapshot.createdAt, now);
      const bucket = map.get(label) ?? [];
      bucket.push({ snapshot, delta });
      map.set(label, bucket);
    });

    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [snapshots]);

  const selectedSnapshot = useMemo(
    () => snapshots.find((item) => item.id === selectedId) ?? snapshots[0] ?? null,
    [snapshots, selectedId],
  );

  const previewText = useMemo(
    () => (selectedSnapshot ? extractPlainText(selectedSnapshot.contentJSON) : ""),
    [selectedSnapshot],
  );

  if (!open) return null;

  const handleRestore = async () => {
    if (!docId || !selectedSnapshot || restoring) return;
    setRestoring(true);
    setStatusMessage(null);
    try {
      const updated = await restoreFromSnapshot(docId, selectedSnapshot.id);
      if (updated) {
        onRestored(updated);
        await refreshSnapshots(docId);
        setStatusMessage("Version restored. Your previous draft was saved in history.");
      }
    } finally {
      setRestoring(false);
    }
  };

  const handleCopy = async () => {
    if (!selectedSnapshot) return;
    const ok = await getStorageAdapter().copyText(previewText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Version history"
      data-testid="version-history-drawer"
    >
      <button
        type="button"
        aria-label="Close version history backdrop"
        onClick={onClose}
        className="flex-1 cursor-default border-0 p-0"
        style={{ backgroundColor: "var(--bg-scene-scrim)" }}
      />

      <aside
        className="lantern-chrome flex h-full w-full max-w-2xl flex-col border-l shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-soft)",
          color: "var(--text-primary)",
        }}
      >
        <header
          className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="flex items-center gap-2">
            <History size={18} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
            <h2 className="text-base font-semibold">Version history</h2>
          </div>
          <button
            type="button"
            className="lantern-icon-btn"
            onClick={onClose}
            aria-label="Close version history"
          >
            <X size={18} />
          </button>
        </header>

        {statusMessage && (
          <p
            role="status"
            className="border-b px-4 py-2.5 text-xs sm:px-6"
            style={{
              borderColor: "var(--border-soft)",
              color: "var(--accent-scene)",
              backgroundColor: "var(--bg-surface-hover)",
            }}
          >
            {statusMessage}
          </p>
        )}

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div
            className="max-h-60 overflow-y-auto border-b p-3 md:max-h-none md:w-64 md:shrink-0 md:border-r md:border-b-0"
            style={{ borderColor: "var(--border-soft)" }}
          >
            {loading ? (
              <p className="px-2 py-4 text-xs" style={{ color: "var(--text-muted)" }}>
                Loading saved versions...
              </p>
            ) : groups.length === 0 ? (
              <p className="px-2 py-4 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                No snapshots yet. Versions are saved automatically as you write and before major changes.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {groups.map((group) => (
                  <section key={group.label} aria-label={group.label}>
                    <h3
                      className="mb-1.5 px-2 text-xs font-semibold tracking-wide uppercase"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {group.label}
                    </h3>
                    <ul className="flex flex-col gap-1">
                      {group.items.map(({ snapshot, delta }) => {
                        const isSelected = selectedSnapshot?.id === snapshot.id;
                        const reasonLabel = formatReasonLabel(snapshot.reason);
                        return (
                          <li key={snapshot.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedId(snapshot.id)}
                              className="flex min-h-[44px] w-full flex-col items-start rounded-md border px-3 py-2 text-left transition-colors"
                              style={{
                                borderColor: isSelected
                                  ? "var(--accent-scene)"
                                  : "transparent",
                                backgroundColor: isSelected
                                  ? "var(--bg-surface-hover)"
                                  : "transparent",
                                color: "var(--text-primary)",
                              }}
                              aria-current={isSelected ? "true" : undefined}
                            >
                              <div className="flex w-full items-center justify-between gap-2 text-sm font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock size={13} aria-hidden="true" />
                                  {formatTime(snapshot.createdAt)}
                                </span>
                                <span
                                  className="text-xs font-normal"
                                  style={{ color: "var(--text-muted)" }}
                                >
                                  {formatWordDelta(delta)}
                                </span>
                              </div>
                              <span
                                className="mt-0.5 text-xs"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {snapshot.wordCount}{" "}
                                {snapshot.wordCount === 1 ? "word" : "words"}
                                {reasonLabel ? ` · ${reasonLabel}` : ""}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            {selectedSnapshot ? (
              <>
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5"
                  style={{ borderColor: "var(--border-soft)" }}
                >
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Read-only preview · {selectedSnapshot.wordCount}{" "}
                    {selectedSnapshot.wordCount === 1 ? "word" : "words"}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: "var(--border-soft)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copied ? "Copied" : "Copy text"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRestore()}
                      disabled={restoring}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
                      style={{
                        borderColor: "var(--accent-scene)",
                        color: "var(--accent-scene)",
                        backgroundColor: "var(--bg-surface-hover)",
                      }}
                    >
                      <RotateCcw size={14} />
                      <span>{restoring ? "Restoring..." : "Restore this version"}</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                  <pre
                    className="whitespace-pre-wrap break-words font-serif text-sm leading-relaxed"
                    style={{
                      fontFamily: "var(--editor-font)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {previewText || "(Empty document)"}
                  </pre>
                </div>
              </>
            ) : (
              <div
                className="flex flex-1 items-center justify-center p-6 text-center text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                Select a saved version to inspect it here.
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
