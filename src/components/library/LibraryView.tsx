// =============================================
// LibraryView.tsx - Home library, mode starters, import dropzone, search, Trash
// =============================================
import { type DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { FilePlus, FileText, Palette, Search, Trash2, Upload } from "@/components/ui/icons";
import { BackupReminder } from "@/components/library/BackupReminder";
import { TrashView } from "@/components/library/TrashView";
import { useDocuments } from "@/stores/useDocuments";
import type { WritingMode } from "@/types/lantern";

export interface LibraryViewProps {
  onOpenDoc: (id: string) => void;
  onNewDoc: (mode: WritingMode, blank?: boolean) => Promise<void>;
  onOpenScenePicker?: () => void;
  showBackupReminder?: boolean;
  onBackupNow?: () => Promise<void>;
  onDismissBackupReminder?: () => void;
}

const MODE_CARDS: Array<{ mode: WritingMode; label: string; description: string }> = [
  { mode: "fiction", label: "Fiction", description: "Chapter heading and scene breaks." },
  { mode: "essay", label: "Essay", description: "Title, thesis, and clear structure." },
  { mode: "poem", label: "Poem", description: "Preserves stanzas and line breaks." },
  { mode: "journal", label: "Journal", description: "Dated entry for freeform notes." },
  { mode: "blog", label: "Blog", description: "Section headings and web links." },
  { mode: "screenplay", label: "Screenplay", description: "Scene headings, action, and dialogue." },
];

type SortOrder = "recent" | "title";

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatUpdatedAt(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function LibraryView({
  onOpenDoc,
  onNewDoc,
  onOpenScenePicker,
  showBackupReminder = false,
  onBackupNow,
  onDismissBackupReminder,
}: LibraryViewProps) {
  const docs = useDocuments((s) => s.docs);
  const trashedDocs = useDocuments((s) => s.trashedDocs);
  const loaded = useDocuments((s) => s.loaded);
  const loadAll = useDocuments((s) => s.loadAll);
  const softDeleteDoc = useDocuments((s) => s.softDeleteDoc);
  const restoreDoc = useDocuments((s) => s.restoreDoc);
  const permanentlyDeleteDoc = useDocuments((s) => s.permanentlyDeleteDoc);
  const importDocFiles = useDocuments((s) => s.importDocFiles);
  const [query, setQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("recent");
  const [showTrash, setShowTrash] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!loaded) void loadAll();
  }, [loaded, loadAll]);

  const filteredDocs = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matched = term
      ? docs.filter(
          (doc) =>
            doc.title.toLowerCase().includes(term) ||
            doc.plainText.toLowerCase().includes(term) ||
            doc.mode.toLowerCase().includes(term),
        )
      : docs;
    return [...matched].sort((a, b) =>
      sortOrder === "title" ? a.title.localeCompare(b.title) : b.updatedAt - a.updatedAt,
    );
  }, [docs, query, sortOrder]);

  const handleImportFiles = async (files: FileList | File[]) => {
    if (files.length === 0) return;
    setImportNotice(null);
    setImportErrors([]);
    const { imported, errors } = await importDocFiles(files);
    if (imported.length > 0) {
      setImportNotice(
        imported.length === 1
          ? `Imported "${imported[0]?.title ?? "Untitled"}".`
          : `Imported ${imported.length} documents.`,
      );
    }
    if (errors.length > 0) setImportErrors(errors);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };
  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  };
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length > 0) void handleImportFiles(event.dataTransfer.files);
  };
  const handleBackupClick = async () => {
    if (!onBackupNow || backupBusy) return;
    setBackupBusy(true);
    try {
      await onBackupNow();
    } finally {
      setBackupBusy(false);
    }
  };

  const surfaceStyle = {
    borderColor: "var(--border-soft)",
    backgroundColor: "var(--bg-surface)",
    color: "var(--text-primary)",
  };

  return (
    <div
      data-testid="library-view"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="lantern-panel relative mx-auto flex w-full max-w-4xl flex-col gap-6 rounded-xl p-5 sm:p-8"
      style={{
        borderColor: isDragging ? "var(--accent-scene)" : "var(--border-soft)",
        color: "var(--text-primary)",
      }}
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {getGreeting(new Date())}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Pick a mode to begin writing, or open a draft from your library.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenScenePicker && (
            <button
              type="button"
              onClick={onOpenScenePicker}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
              style={surfaceStyle}
            >
              <Palette size={15} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
              <span>Scene mood</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTrash((open) => !open)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
            style={{
              ...surfaceStyle,
              borderColor: showTrash ? "var(--accent-scene)" : "var(--border-soft)",
              color: showTrash ? "var(--accent-scene)" : "var(--text-primary)",
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
            <span>
              {showTrash
                ? "Back to library"
                : trashedDocs.length > 0
                  ? `Trash (${trashedDocs.length})`
                  : "Trash"}
            </span>
          </button>
        </div>
      </header>

      {showBackupReminder && onBackupNow && onDismissBackupReminder && (
        <BackupReminder
          onBackupNow={handleBackupClick}
          onDismiss={onDismissBackupReminder}
          busy={backupBusy}
        />
      )}

      {showTrash ? (
        <TrashView
          docs={trashedDocs}
          onRestore={restoreDoc}
          onPermanentDelete={permanentlyDeleteDoc}
          onBack={() => setShowTrash(false)}
        />
      ) : (
        <>
          <section aria-label="New document">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-wide">New document</h2>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.txt"
                multiple
                className="sr-only"
                aria-label="Import markdown or text files"
                onChange={(event) => {
                  if (event.target.files) {
                    void handleImportFiles(event.target.files);
                    event.target.value = "";
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                style={surfaceStyle}
              >
                <Upload size={14} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
                <span>Import .md or .txt</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MODE_CARDS.map((card) => (
                <div
                  key={card.mode}
                  className="flex flex-col justify-between gap-3 rounded-lg border p-4"
                  style={surfaceStyle}
                >
                  <div>
                    <h3 className="lantern-brand text-base" style={{ color: "var(--accent-scene)" }}>
                      {card.label}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {card.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onNewDoc(card.mode, false)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: "var(--border-strong)",
                        color: "var(--text-primary)",
                        backgroundColor: "var(--bg-surface-hover)",
                      }}
                    >
                      <FilePlus size={14} aria-hidden="true" />
                      <span>Start</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onNewDoc(card.mode, true)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-md border px-3 py-1.5 text-xs"
                      style={{ borderColor: "var(--border-soft)", color: "var(--text-muted)" }}
                    >
                      Blank
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {(isDragging || importNotice || importErrors.length > 0) && (
            <div
              role="status"
              className="rounded-lg border px-4 py-3 text-xs"
              style={{
                ...surfaceStyle,
                borderColor: isDragging ? "var(--accent-scene)" : "var(--border-soft)",
              }}
            >
              {isDragging && (
                <p style={{ color: "var(--accent-scene)" }}>
                  Drop .md or .txt files anywhere here to add them as new documents.
                </p>
              )}
              {importNotice && <p style={{ color: "var(--accent-scene)" }}>{importNotice}</p>}
              {importErrors.map((err) => (
                <p key={err} className="mt-1" style={{ color: "var(--text-muted)" }}>
                  {err}
                </p>
              ))}
            </div>
          )}

          <section aria-label="Your documents" className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold tracking-wide">
                Your documents ({docs.length})
              </h2>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex items-center">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3"
                    style={{ color: "var(--text-muted)" }}
                    aria-hidden="true"
                  />
                  <label htmlFor="library-search" className="sr-only">
                    Search documents
                  </label>
                  <input
                    id="library-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search titles or text"
                    className="min-h-[40px] w-full rounded-md border py-1.5 pr-3 pl-9 text-xs sm:w-56"
                    style={surfaceStyle}
                  />
                </div>
                <label htmlFor="library-sort" className="sr-only">
                  Sort documents
                </label>
                <select
                  id="library-sort"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                  className="min-h-[40px] rounded-md border px-3 py-1.5 text-xs"
                  style={surfaceStyle}
                >
                  <option value="recent">Sort: Recent</option>
                  <option value="title">Sort: Title</option>
                </select>
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <div
                className="rounded-lg border px-5 py-8 text-center text-sm"
                style={{ ...surfaceStyle, color: "var(--text-muted)" }}
              >
                {docs.length === 0
                  ? "No documents yet. Choose a mode above or drop a .md or .txt file here."
                  : "No documents match your search."}
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {filteredDocs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 sm:px-4"
                    style={surfaceStyle}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDoc(doc.id)}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <FileText
                        size={17}
                        className="shrink-0"
                        style={{ color: "var(--accent-scene)" }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{doc.title || "Untitled"}</p>
                        <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                          {doc.mode} · {doc.wordCount}{" "}
                          {doc.wordCount === 1 ? "word" : "words"} · {formatUpdatedAt(doc.updatedAt)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void softDeleteDoc(doc.id)}
                      aria-label={`Move ${doc.title || "Untitled"} to trash`}
                      title="Move to trash"
                      className="lantern-icon-btn shrink-0"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
