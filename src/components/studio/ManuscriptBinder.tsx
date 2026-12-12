// =============================================
// ManuscriptBinder.tsx - Translucent left manuscript outline sidebar
// =============================================
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Plus,
  Search,
  Trash2,
  X,
} from "@/components/ui/icons";
import { WRITING_MODES } from "@/lib/modes";
import type { BinderSection, Doc, WritingMode } from "@/types/lantern";

export interface ManuscriptBinderProps {
  open: boolean;
  docs: Doc[];
  activeDocId: string | null;
  activeDocWords: number;
  onSelectDoc: (id: string) => void;
  onAddDoc: (section: BinderSection) => Promise<void>;
  onAddFromTemplate?: (mode: WritingMode, section: BinderSection) => Promise<void>;
  onReorderDoc: (id: string, direction: "up" | "down") => Promise<void>;
  onDeleteDoc: (id: string) => Promise<void>;
  onCloseMobile?: () => void;
}

interface SectionConfig {
  key: BinderSection;
  label: string;
  emptyHint: string;
}

const SECTIONS: SectionConfig[] = [
  { key: "front", label: "Front matter", emptyHint: "Title page, dedication, preface" },
  { key: "body", label: "Body matter", emptyHint: "Chapters and scenes" },
  { key: "back", label: "Back matter", emptyHint: "Epilogue, acknowledgments, notes" },
];

function resolveSection(doc: Doc): BinderSection {
  if (doc.section === "front" || doc.section === "back") return doc.section;
  return "body";
}

function sortByBinderOrder(items: Doc[]): Doc[] {
  return [...items].sort((a, b) => (a.order !== b.order ? a.order - b.order : a.createdAt - b.createdAt));
}

const ICON_BTN_SM = "inline-flex h-6 w-6 items-center justify-center rounded-sm disabled:opacity-30";

export function ManuscriptBinder({
  open,
  docs,
  activeDocId,
  activeDocWords,
  onSelectDoc,
  onAddDoc,
  onAddFromTemplate,
  onReorderDoc,
  onDeleteDoc,
  onCloseMobile,
}: ManuscriptBinderProps) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<BinderSection, boolean>>({ front: false, body: false, back: false });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = normalizedQuery.length > 0;

  const groupedDocs = useMemo(() => {
    const buckets: Record<BinderSection, Doc[]> = { front: [], body: [], back: [] };
    for (const doc of docs) buckets[resolveSection(doc)].push(doc);
    return { front: sortByBinderOrder(buckets.front), body: sortByBinderOrder(buckets.body), back: sortByBinderOrder(buckets.back) };
  }, [docs]);

  const bodyChapterNumberById = useMemo(() => {
    const map = new Map<string, number>();
    groupedDocs.body.forEach((doc, index) => map.set(doc.id, index + 1));
    return map;
  }, [groupedDocs.body]);

  const filteredBySection = useMemo(() => {
    if (!isFiltering) return groupedDocs;
    const matches = (doc: Doc) =>
      doc.title.toLowerCase().includes(normalizedQuery) || doc.plainText.toLowerCase().includes(normalizedQuery);
    return { front: groupedDocs.front.filter(matches), body: groupedDocs.body.filter(matches), back: groupedDocs.back.filter(matches) };
  }, [groupedDocs, isFiltering, normalizedQuery]);

  const totalWords = useMemo(() => {
    const summed = docs.reduce((acc, doc) => acc + (doc.id === activeDocId ? activeDocWords : doc.wordCount), 0);
    return Math.max(summed, activeDocWords);
  }, [docs, activeDocId, activeDocWords]);

  if (!open) return null;

  const runAction = async (key: string, label: string, action: () => Promise<void>) => {
    if (busyKey !== null) return;
    setBusyKey(key);
    try {
      await action();
    } catch (error) {
      console.error(`Failed to ${label}:`, error);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelect = (id: string) => {
    onSelectDoc(id);
    if (onCloseMobile && typeof window !== "undefined" && window.innerWidth < 1024) {
      onCloseMobile();
    }
  };

  const handleAdd = (section: BinderSection) =>
    runAction(`add:${section}`, "add manuscript document", async () => {
      setCollapsed((prev) => ({ ...prev, [section]: false }));
      await onAddDoc(section);
    });

  const handleReorder = (id: string, direction: "up" | "down") =>
    runAction(`reorder:${id}:${direction}`, "reorder manuscript document", () => onReorderDoc(id, direction));

  const handleDelete = (id: string) =>
    runAction(`delete:${id}`, "move manuscript document to trash", () => onDeleteDoc(id));

  const totalMatches = filteredBySection.front.length + filteredBySection.body.length + filteredBySection.back.length;

  return (
    <>
      {onCloseMobile && (
        <button
          type="button"
          aria-label="Close manuscript binder"
          onClick={onCloseMobile}
          className="lantern-no-print fixed inset-0 z-30 border-0 p-0 lg:hidden"
          style={{ backgroundColor: "var(--bg-scene-scrim)" }}
        />
      )}

      <aside
        data-testid="manuscript-binder"
        aria-label="Manuscript binder"
        className="lantern-no-print lantern-chrome lantern-studio-sidebar fixed inset-y-0 left-0 z-40 flex h-full w-72 max-w-[85vw] flex-col border-r lg:static lg:z-auto lg:w-64 lg:max-w-none lg:shrink-0"
        style={{ borderColor: "var(--border-soft)", color: "var(--text-primary)" }}
      >
        <header
          className="flex items-center justify-between gap-2 border-b px-3.5 py-3"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <h2 className="truncate text-sm font-semibold tracking-tight">Manuscript</h2>
          <div className="relative flex items-center gap-1">
            <button
              type="button"
              data-testid="binder-add-chapter"
              disabled={busyKey !== null}
              onClick={() => void handleAdd("body")}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50"
              style={{
                borderColor: "var(--border-soft)",
                color: "var(--text-primary)",
                backgroundColor: "var(--bg-surface-hover)",
              }}
              aria-label="Add chapter to body matter"
            >
              <Plus size={14} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
              <span>Add</span>
            </button>
            {onAddFromTemplate && (
              <button
                type="button"
                data-testid="binder-template-menu-toggle"
                aria-label="New document from template"
                aria-expanded={templateMenuOpen}
                onClick={() => setTemplateMenuOpen((v) => !v)}
                className="inline-flex min-h-[36px] min-w-[30px] items-center justify-center rounded-md border px-1.5 text-xs transition-colors"
                style={{
                  borderColor: "var(--border-soft)",
                  color: "var(--text-muted)",
                  backgroundColor: "var(--bg-surface-hover)",
                }}
              >
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            )}
            {templateMenuOpen && onAddFromTemplate && (
              <div
                className="lantern-chrome absolute right-0 top-10 z-30 w-48 rounded-lg border p-1 shadow-xl"
                style={{ borderColor: "var(--border-soft)" }}
                data-testid="binder-template-menu"
              >
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  From template
                </p>
                {WRITING_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      void runAction(`tpl:${m.id}`, "create from template", () =>
                        onAddFromTemplate(m.id, "body"),
                      );
                    }}
                    className="flex min-h-[34px] w-full items-center justify-between rounded px-2.5 text-left text-xs hover:bg-[var(--bg-surface-hover)]"
                  >
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            )}
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lantern-icon-btn lg:hidden"
                aria-label="Close manuscript binder"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        <div className="border-b px-3 py-2.5" style={{ borderColor: "var(--border-soft)" }}>
          <div className="relative flex items-center">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <label htmlFor="manuscript-binder-search" className="sr-only">
              Filter manuscript documents
            </label>
            <input
              id="manuscript-binder-search"
              data-testid="binder-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter chapters..."
              className="min-h-[36px] w-full rounded-md border py-1.5 pr-7 pl-8 text-xs"
              style={{
                borderColor: "var(--border-soft)",
                backgroundColor: "var(--bg-panel)",
                color: "var(--text-primary)",
              }}
            />
            {isFiltering && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-sm"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <nav aria-label="Manuscript sections" className="min-h-0 flex-1 overflow-y-auto px-2 py-2.5">
          {isFiltering && totalMatches === 0 ? (
            <p className="px-2.5 py-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
              No chapters match "{query.trim()}".
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {SECTIONS.map((section) => {
                const items = filteredBySection[section.key];
                const totalInSection = groupedDocs[section.key].length;
                const isCollapsed = !isFiltering && collapsed[section.key];

                return (
                  <section key={section.key} aria-label={section.label}>
                    <div className="flex items-center justify-between gap-1 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsed((prev) => ({ ...prev, [section.key]: !prev[section.key] }))
                        }
                        aria-expanded={!isCollapsed}
                        className="flex min-h-[32px] min-w-0 flex-1 items-center gap-1.5 rounded-sm px-1 text-left text-xs font-semibold tracking-wide uppercase transition-colors"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {isCollapsed ? (
                          <ChevronRight size={13} className="shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown size={13} className="shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{section.label}</span>
                        {totalInSection > 0 && (
                          <span className="ml-0.5 font-normal tabular-nums opacity-75">
                            {totalInSection}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void handleAdd(section.key)}
                        aria-label={`Add document to ${section.label.toLowerCase()}`}
                        title={`Add to ${section.label}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm transition-colors hover:opacity-100 disabled:opacity-40"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>

                    {!isCollapsed && (
                      <div className="mt-0.5">
                        {items.length === 0 ? (
                          <p
                            className="px-3 py-1.5 text-xs opacity-75"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {isFiltering ? "No matches" : section.emptyHint}
                          </p>
                        ) : (
                          <ul className="flex flex-col gap-0.5">
                            {items.map((doc, index) => {
                              const isActive = doc.id === activeDocId;
                              const chapterNumber =
                                section.key === "body"
                                  ? bodyChapterNumberById.get(doc.id)
                                  : undefined;
                              const docTitle = doc.title.trim() || "Untitled";

                              return (
                                <li
                                  key={doc.id}
                                  className="group relative flex items-center rounded-r-md transition-colors hover:bg-[var(--bg-surface-hover)]"
                                    style={{
                                      borderLeft: isActive ? "3px solid var(--accent-scene)" : "3px solid transparent",
                                      backgroundColor: isActive ? "var(--bg-surface-hover)" : undefined,
                                    }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleSelect(doc.id)}
                                    aria-current={isActive ? "page" : undefined}
                                    className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2 py-1.5 pr-1 pl-2 text-left text-sm"
                                    style={{
                                      color: "var(--text-primary)",
                                      fontWeight: isActive ? 600 : 400,
                                    }}
                                  >
                                    <GripVertical
                                      size={12}
                                      className="shrink-0 opacity-0 transition-opacity group-hover:opacity-50 group-focus-within:opacity-50"
                                      style={{ color: "var(--text-muted)" }}
                                      aria-hidden="true"
                                    />
                                    {chapterNumber !== undefined && (
                                      <span
                                        className="w-4 shrink-0 text-right text-xs tabular-nums"
                                        style={{
                                          color: isActive
                                            ? "var(--accent-scene)"
                                            : "var(--text-muted)",
                                        }}
                                      >
                                        {chapterNumber}
                                      </span>
                                    )}
                                    <span className="truncate text-[13px] leading-snug">
                                      {docTitle}
                                    </span>
                                  </button>

                                  <div className="flex shrink-0 items-center gap-0.5 pr-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                                    {!isFiltering && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={index === 0 || busyKey !== null}
                                          onClick={() => void handleReorder(doc.id, "up")}
                                          aria-label={`Move ${docTitle} up`}
                                          title="Move up"
                                          className={ICON_BTN_SM}
                                          style={{ color: "var(--text-muted)" }}
                                        >
                                          <ArrowUp size={12} aria-hidden="true" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={index === items.length - 1 || busyKey !== null}
                                          onClick={() => void handleReorder(doc.id, "down")}
                                          aria-label={`Move ${docTitle} down`}
                                          title="Move down"
                                          className={ICON_BTN_SM}
                                          style={{ color: "var(--text-muted)" }}
                                        >
                                          <ArrowDown size={12} aria-hidden="true" />
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busyKey !== null}
                                      onClick={() => void handleDelete(doc.id)}
                                      aria-label={`Move ${docTitle} to trash`}
                                      title="Move to trash"
                                      className={ICON_BTN_SM}
                                      style={{ color: "var(--text-muted)" }}
                                    >
                                      <Trash2 size={12} aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </nav>

        <footer
          className="flex flex-col gap-1.5 border-t px-3.5 py-2.5 text-xs"
          style={{ borderColor: "var(--border-soft)", color: "var(--text-muted)" }}
        >
          <p className="tabular-nums">
            {activeDocWords.toLocaleString()} of {totalWords.toLocaleString()} words
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="lantern-brand text-xs tracking-wide" style={{ color: "var(--accent-scene)" }}>
              Lantern
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] opacity-80">
              <Check size={12} style={{ color: "var(--accent-scene)" }} aria-hidden="true" />
              <span>Local</span>
            </span>
          </div>
        </footer>
      </aside>
    </>
  );
}
