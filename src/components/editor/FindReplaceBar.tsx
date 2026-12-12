// =============================================
// FindReplaceBar.tsx - Compact docked Find and Replace bar for TipTap
// =============================================
import "@/styles/studio.css";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Editor } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { ArrowDown, ArrowUp, Replace, Search, X } from "@/components/ui/icons";

export interface FindReplaceBarProps {
  open: boolean;
  editor: Editor | null;
  onClose: () => void;
}

export interface FindMatchRange {
  from: number;
  to: number;
}

interface TextSegment {
  textStart: number;
  docPos: number;
  length: number;
}

function mapTextOffsetToDocPos(
  segments: TextSegment[],
  offset: number,
  isEnd: boolean,
): number | null {
  for (const segment of segments) {
    const segmentEnd = segment.textStart + segment.length;
    const within = isEnd
      ? offset > segment.textStart && offset <= segmentEnd
      : offset >= segment.textStart && offset < segmentEnd;
    if (within) {
      const localOffset = Math.min(Math.max(offset - segment.textStart, 0), segment.length);
      return segment.docPos + localOffset;
    }
  }
  const last = segments[segments.length - 1];
  if (isEnd && last && offset >= last.textStart + last.length) {
    return last.docPos + last.length;
  }
  return null;
}

function collectRunMatches(
  text: string,
  segments: TextSegment[],
  needleLower: string,
  results: FindMatchRange[],
): void {
  if (segments.length === 0 || text.length === 0 || needleLower.length === 0) return;
  const haystackLower = text.toLowerCase();
  let searchFrom = 0;

  while (searchFrom <= haystackLower.length - needleLower.length) {
    const foundIndex = haystackLower.indexOf(needleLower, searchFrom);
    if (foundIndex === -1) break;
    const from = mapTextOffsetToDocPos(segments, foundIndex, false);
    const to = mapTextOffsetToDocPos(segments, foundIndex + needleLower.length, true);
    if (from !== null && to !== null && to > from) {
      results.push({ from, to });
    }
    searchFrom = foundIndex + needleLower.length;
  }
}

export function findMatchesInDoc(doc: ProseMirrorNode, query: string): FindMatchRange[] {
  if (query.length === 0) return [];
  const needleLower = query.toLowerCase();
  const results: FindMatchRange[] = [];

  doc.descendants((node, blockPos) => {
    if (!node.isTextblock) return true;
    let runText = "";
    let runSegments: TextSegment[] = [];

    const flushRun = (): void => {
      if (runSegments.length > 0) {
        collectRunMatches(runText, runSegments, needleLower, results);
        runText = "";
        runSegments = [];
      }
    };

    node.forEach((child, offset) => {
      if (child.isText && typeof child.text === "string" && child.text.length > 0) {
        runSegments.push({
          textStart: runText.length,
          docPos: blockPos + 1 + offset,
          length: child.text.length,
        });
        runText += child.text;
      } else {
        flushRun();
      }
    });

    flushRun();
    return false;
  });

  return results;
}

export function FindReplaceBar({ open, editor, onClose }: FindReplaceBarProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matches, setMatches] = useState<FindMatchRange[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const findInputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef(false);

  const selectRange = useCallback(
    (range: FindMatchRange): void => {
      if (!editor) return;
      editor
        .chain()
        .setTextSelection({ from: range.from, to: range.to })
        .scrollIntoView()
        .run();
    },
    [editor],
  );

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    if (editor) {
      const { from, to, empty } = editor.state.selection;
      if (!empty) {
        const selected = editor.state.doc.textBetween(from, to, "\n").trim();
        if (selected.length > 0 && selected.length <= 80 && !selected.includes("\n")) {
          setQuery(selected);
        }
      }
    }

    const frame = window.requestAnimationFrame(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, editor]);

  useEffect(() => {
    if (!open || !editor) {
      setMatches([]);
      setActiveIndex(0);
      return;
    }

    const syncMatches = (): void => {
      const nextMatches = findMatchesInDoc(editor.state.doc, query);
      setMatches(nextMatches);
      setActiveIndex((prev) => {
        if (nextMatches.length === 0) return 0;
        return prev >= nextMatches.length ? 0 : prev;
      });
    };

    syncMatches();
    editor.on("update", syncMatches);
    return () => {
      editor.off("update", syncMatches);
    };
  }, [open, editor, query]);

  const handleClose = useCallback((): void => {
    onClose();
    editor?.commands.focus();
  }, [editor, onClose]);

  const handleJump = useCallback(
    (direction: 1 | -1): void => {
      if (!editor || matches.length === 0) return;
      const nextIndex = (activeIndex + direction + matches.length) % matches.length;
      setActiveIndex(nextIndex);
      const target = matches[nextIndex];
      if (target) selectRange(target);
    },
    [editor, matches, activeIndex, selectRange],
  );

  const handleQueryChange = (nextQuery: string): void => {
    setQuery(nextQuery);
    if (!editor || nextQuery.length === 0) {
      setMatches([]);
      setActiveIndex(0);
      return;
    }
    const nextMatches = findMatchesInDoc(editor.state.doc, nextQuery);
    setMatches(nextMatches);
    setActiveIndex(0);
    if (nextMatches[0]) selectRange(nextMatches[0]);
  };

  const handleReplaceCurrent = useCallback((): void => {
    if (!editor || query.length === 0 || matches.length === 0) return;
    const safeIndex = activeIndex < matches.length ? activeIndex : 0;
    const currentMatch = matches[safeIndex];
    if (!currentMatch) return;

    const tr = editor.state.tr;
    if (replacement.length === 0) {
      tr.delete(currentMatch.from, currentMatch.to);
    } else {
      tr.insertText(replacement, currentMatch.from, currentMatch.to);
    }
    editor.view.dispatch(tr);

    const updatedMatches = findMatchesInDoc(editor.state.doc, query);
    setMatches(updatedMatches);
    if (updatedMatches.length === 0) {
      setActiveIndex(0);
      return;
    }
    const afterReplacePos = currentMatch.from + replacement.length;
    const nextFoundIdx = updatedMatches.findIndex((m) => m.from >= afterReplacePos);
    const nextIndex = nextFoundIdx >= 0 ? nextFoundIdx : 0;
    setActiveIndex(nextIndex);
    const nextTarget = updatedMatches[nextIndex];
    if (nextTarget) selectRange(nextTarget);
  }, [editor, query, matches, activeIndex, replacement, selectRange]);

  const handleReplaceAll = useCallback((): void => {
    if (!editor || query.length === 0 || matches.length === 0) return;
    const tr = editor.state.tr;
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const match = matches[i];
      if (!match) continue;
      if (replacement.length === 0) {
        tr.delete(match.from, match.to);
      } else {
        tr.insertText(replacement, match.from, match.to);
      }
    }
    editor.view.dispatch(tr);
    setMatches(findMatchesInDoc(editor.state.doc, query));
    setActiveIndex(0);
  }, [editor, query, matches, replacement]);

  const handleBarKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      handleClose();
    }
  };

  const handleFindInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleJump(event.shiftKey ? -1 : 1);
    }
  };

  const handleReplaceInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleReplaceCurrent();
    }
  };

  if (!open) return null;

  const hasQuery = query.length > 0;
  const hasMatches = matches.length > 0;
  const safeIndex = hasMatches ? Math.min(activeIndex, matches.length - 1) : 0;
  const countLabel = !hasQuery
    ? ""
    : hasMatches
      ? `${safeIndex + 1} of ${matches.length}`
      : "No matches";

  return (
    <div
      role="search"
      aria-label="Find and replace"
      className="lantern-find-bar lantern-no-print"
      data-testid="find-replace-bar"
      onKeyDown={handleBarKeyDown}
    >
      <div className="lantern-find-row">
        <div className="lantern-find-field">
          <Search size={15} className="lantern-find-field-icon" aria-hidden="true" />
          <input
            ref={findInputRef}
            type="text"
            className="lantern-find-input"
            aria-label="Find in document"
            placeholder="Find..."
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={handleFindInputKeyDown}
            data-testid="find-input"
          />
        </div>
        <span className="lantern-find-count" aria-live="polite" data-testid="find-match-count">
          {countLabel}
        </span>
        <button
          type="button"
          className="lantern-find-btn"
          aria-label="Previous match"
          title="Previous match (Shift+Enter)"
          disabled={!hasMatches}
          onClick={() => handleJump(-1)}
          data-testid="find-prev-btn"
        >
          <ArrowUp size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="lantern-find-btn"
          aria-label="Next match"
          title="Next match (Enter)"
          disabled={!hasMatches}
          onClick={() => handleJump(1)}
          data-testid="find-next-btn"
        >
          <ArrowDown size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="lantern-find-btn"
          aria-label="Close find and replace"
          title="Close (Esc)"
          onClick={handleClose}
          data-testid="find-close-btn"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="lantern-find-row">
        <div className="lantern-find-field">
          <Replace size={15} className="lantern-find-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="lantern-find-input"
            aria-label="Replace with"
            placeholder="Replace with..."
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
            onKeyDown={handleReplaceInputKeyDown}
            data-testid="replace-input"
          />
        </div>
        <button
          type="button"
          className="lantern-find-btn"
          disabled={!hasMatches}
          onClick={handleReplaceCurrent}
          data-testid="replace-current-btn"
        >
          Replace
        </button>
        <button
          type="button"
          className="lantern-find-btn"
          disabled={!hasMatches}
          onClick={handleReplaceAll}
          data-testid="replace-all-btn"
        >
          Replace all
        </button>
      </div>
    </div>
  );
}
