// =============================================
// LanternEditor.tsx - Core TipTap rich-text editor with autosave and momentum hooks
// =============================================
import "@/styles/editor.css";

import { useCallback, useEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Typography from "@tiptap/extension-typography";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import type { WritingMode } from "@/types/lantern";
import { countWords, extractPlainText } from "@/lib/wordCount";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { EditorBubbleMenu } from "@/components/editor/EditorBubbleMenu";
import { FindReplaceBar } from "@/components/editor/FindReplaceBar";
import { ScreenplayExtension } from "@/components/editor/extensions/screenplay";

export interface LanternEditorSavePayload {
  contentJSON: JSONContent;
  plainText: string;
  wordCount: number;
}

export interface BookHeaderProps {
  breadcrumb?: string;
  chapterNumber?: number | null;
  title: string;
  onTitleChange: (title: string) => void;
}

export interface LanternEditorProps {
  docId: string;
  mode: WritingMode;
  initialContent: JSONContent;
  toolbarVisible?: boolean;
  findOpen?: boolean;
  onCloseFind?: () => void;
  bookHeader?: BookHeaderProps;
  onSave: (payload: LanternEditorSavePayload) => void | Promise<void>;
  onSaveStatusChange?: (status: "saved" | "saving") => void;
  onWordCountChange?: (wordCount: number) => void;
  onCharInserted?: (count: number) => void;
  onEditorKeyDown?: (event: KeyboardEvent) => void;
}

const AUTOSAVE_DEBOUNCE_MS = 800;
const AUTOSAVE_MAX_WAIT_MS = 2000;

const MODE_PLACEHOLDERS: Record<WritingMode, string> = {
  fiction: "Begin your story...",
  essay: "Start with a clear thought...",
  poem: "Write the first line...",
  journal: "What is on your mind today...",
  blog: "Share an idea...",
  screenplay: "FADE IN: begin your scene...",
};

function getModePlaceholder(mode: WritingMode): string {
  return MODE_PLACEHOLDERS[mode] ?? "Start writing...";
}

export function LanternEditor({
  docId,
  mode,
  initialContent,
  toolbarVisible = false,
  findOpen = false,
  onCloseFind,
  bookHeader,
  onSave,
  onSaveStatusChange,
  onWordCountChange,
  onCharInserted,
  onEditorKeyDown,
}: LanternEditorProps) {
  const modeRef = useRef<WritingMode>(mode);
  const activeDocIdRef = useRef<string>(docId);
  const onSaveRef = useRef(onSave);
  const onSaveStatusChangeRef = useRef(onSaveStatusChange);
  const onWordCountChangeRef = useRef(onWordCountChange);
  const onCharInsertedRef = useRef(onCharInserted);
  const onEditorKeyDownRef = useRef(onEditorKeyDown);
  const editorRef = useRef<Editor | null>(null);

  const dirtyRef = useRef(false);
  const isSyncingDocRef = useRef(false);
  const prevCharCountRef = useRef(0);
  const pendingPayloadRef = useRef<LanternEditorSavePayload | null>(null);
  const pendingSaveFnRef = useRef<LanternEditorProps["onSave"] | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  modeRef.current = mode;
  onSaveRef.current = onSave;
  onSaveStatusChangeRef.current = onSaveStatusChange;
  onWordCountChangeRef.current = onWordCountChange;
  onCharInsertedRef.current = onCharInserted;
  onEditorKeyDownRef.current = onEditorKeyDown;

  const clearTimers = useCallback((): void => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (maxWaitTimerRef.current !== null) {
      clearTimeout(maxWaitTimerRef.current);
      maxWaitTimerRef.current = null;
    }
  }, []);

  const flushSave = useCallback(async (): Promise<void> => {
    clearTimers();

    if (!dirtyRef.current || !pendingPayloadRef.current) {
      return;
    }

    const payload = pendingPayloadRef.current;
    const saveFn = pendingSaveFnRef.current ?? onSaveRef.current;

    dirtyRef.current = false;
    pendingPayloadRef.current = null;
    pendingSaveFnRef.current = null;

    try {
      await Promise.resolve(saveFn(payload));
      if (!dirtyRef.current) {
        onSaveStatusChangeRef.current?.("saved");
      }
    } catch (error) {
      dirtyRef.current = true;
      pendingPayloadRef.current = payload;
      pendingSaveFnRef.current = saveFn;
      console.error("Lantern autosave failed:", error);
    }
  }, [clearTimers]);

  const scheduleSave = useCallback(
    (payload: LanternEditorSavePayload): void => {
      pendingPayloadRef.current = payload;
      pendingSaveFnRef.current = onSaveRef.current;

      if (!dirtyRef.current) {
        dirtyRef.current = true;
        onSaveStatusChangeRef.current?.("saving");
      }

      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void flushSave();
      }, AUTOSAVE_DEBOUNCE_MS);

      if (maxWaitTimerRef.current === null) {
        maxWaitTimerRef.current = setTimeout(() => {
          void flushSave();
        }, AUTOSAVE_MAX_WAIT_MS);
      }
    },
    [flushSave],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
      Typography.configure({
        emDash: false,
      }),
      CharacterCount,
      Placeholder.configure({
        placeholder: () => getModePlaceholder(modeRef.current),
      }),
      Highlight,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      ScreenplayExtension.configure({
        enabled: mode === "screenplay",
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        spellcheck: "true",
        "aria-label": "Document editor",
      },
      handleKeyDown: (view, event) => {
        onEditorKeyDownRef.current?.(event);
        if (
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey
        ) {
          const { selection } = view.state;
          const parent = selection.$from.parent;
          if (
            selection.empty &&
            parent.type.name === "paragraph" &&
            parent.textContent.trim() === "***"
          ) {
            const activeEditor = editorRef.current;
            if (activeEditor) {
              event.preventDefault();
              activeEditor
                .chain()
                .focus()
                .deleteRange({
                  from: selection.$from.start(),
                  to: selection.$from.end(),
                })
                .setHorizontalRule()
                .run();
              return true;
            }
          }
        }
        return false;
      },
    },
    onCreate: ({ editor: createdEditor }) => {
      editorRef.current = createdEditor;
      prevCharCountRef.current = createdEditor.state.doc.textContent.length;
      const initialText = extractPlainText(createdEditor.getJSON());
      onWordCountChangeRef.current?.(countWords(initialText));
      onSaveStatusChangeRef.current?.("saved");
    },
    onUpdate: ({ editor: updatedEditor }) => {
      if (isSyncingDocRef.current) {
        return;
      }

      const nextLength = updatedEditor.state.doc.textContent.length;
      const charDelta = nextLength - prevCharCountRef.current;
      prevCharCountRef.current = nextLength;

      if (charDelta > 0) {
        onCharInsertedRef.current?.(charDelta);
      }

      const contentJSON = updatedEditor.getJSON();
      const plainText = extractPlainText(contentJSON);
      const wordCount = countWords(plainText);

      onWordCountChangeRef.current?.(wordCount);
      scheduleSave({ contentJSON, plainText, wordCount });
    },
  });

  editorRef.current = editor;

  useEffect(() => {
    if (!editor) return;
    editor.commands.setScreenplayEnabled(mode === "screenplay");
  }, [editor, mode]);

  // Sync content cleanly when docId changes, flushing any pending save for the previous doc first.
  useEffect(() => {
    if (!editor) return;
    if (activeDocIdRef.current === docId) {
      return;
    }

    void flushSave();
    activeDocIdRef.current = docId;

    isSyncingDocRef.current = true;
    editor.commands.setContent(initialContent, false);
    isSyncingDocRef.current = false;

    prevCharCountRef.current = editor.state.doc.textContent.length;
    const syncedText = extractPlainText(editor.getJSON());
    onWordCountChangeRef.current?.(countWords(syncedText));
    onSaveStatusChangeRef.current?.("saved");
  }, [docId, editor, flushSave, initialContent]);

  // Flush pending edits when the page hides or unloads, and on component unmount.
  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "hidden") {
        void flushSave();
      }
    };

    const handlePageHide = (): void => {
      void flushSave();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      void flushSave();
    };
  }, [flushSave]);

  return (
    <div
      className="lantern-editor-root"
      data-testid="lantern-editor"
      data-mode={mode}
    >
      <div className="lantern-editor-toolbar-slot">
        {toolbarVisible && <EditorToolbar editor={editor} />}
      </div>
      <div className="lantern-editor-find-slot">
        {findOpen && onCloseFind && (
          <FindReplaceBar open={findOpen} editor={editor} onClose={onCloseFind} />
        )}
      </div>
      <div className="lantern-editor-bubble-slot">
        <EditorBubbleMenu editor={editor} />
      </div>
      {bookHeader && (
        <div className="lantern-book-header" data-testid="book-header">
          {bookHeader.breadcrumb && (
            <p className="lantern-book-breadcrumb">{bookHeader.breadcrumb}</p>
          )}
          {bookHeader.chapterNumber !== null && bookHeader.chapterNumber !== undefined && (
            <p className="lantern-book-chapter-num" aria-hidden="true">
              {bookHeader.chapterNumber}
            </p>
          )}
          <label className="sr-only" htmlFor="lantern-book-chapter-title">
            Chapter title
          </label>
          <input
            id="lantern-book-chapter-title"
            type="text"
            value={bookHeader.title}
            onChange={(event) => bookHeader.onTitleChange(event.target.value)}
            placeholder="Untitled"
            className="lantern-book-chapter-title w-full border-0 bg-transparent text-center outline-none"
          />
        </div>
      )}
      <div className="lantern-editor-canvas" data-testid="editor-content">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
