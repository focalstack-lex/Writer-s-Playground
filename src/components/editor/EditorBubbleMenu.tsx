// =============================================
// EditorBubbleMenu.tsx - Reedsy Studio 2-row dark compact floating selection menu
// =============================================
import "@/styles/studio.css";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { BubbleMenu } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Check, Code,
  Heading1, Highlighter, Italic, Link, List, ListOrdered,
  Quote, RemoveFormatting, Strikethrough, Type, Underline, X,
} from "@/components/ui/icons";
import { normalizeLinkUrl } from "@/components/editor/EditorToolbar";

export interface EditorBubbleMenuProps {
  editor: Editor | null;
}

type TextAlignmentValue = "left" | "center" | "right";
const SMALL_SCREEN_QUERY = "(max-width: 639px)";

function readIsSmallScreen(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(SMALL_SCREEN_QUERY).matches;
}

function keepSelection(event: MouseEvent<HTMLButtonElement>): void {
  event.preventDefault();
}

function getCurrentAlignment(editor: Editor): TextAlignmentValue {
  if (editor.isActive({ textAlign: "center" })) return "center";
  if (editor.isActive({ textAlign: "right" })) return "right";
  return "left";
}

function getNextAlignment(current: TextAlignmentValue): TextAlignmentValue {
  if (current === "left") return "center";
  return current === "center" ? "right" : "left";
}

function renderAlignmentIcon(alignment: TextAlignmentValue): ReactNode {
  if (alignment === "center") return <AlignCenter size={15} aria-hidden="true" />;
  if (alignment === "right") return <AlignRight size={15} aria-hidden="true" />;
  return <AlignLeft size={15} aria-hidden="true" />;
}

interface BubbleButtonItem {
  id: string;
  label: string;
  title?: string;
  active?: boolean;
  dataAlign?: TextAlignmentValue;
  onClick: () => void;
  icon: ReactNode;
  dividerAfter?: boolean;
}

function BubbleRow({ items }: { items: BubbleButtonItem[] }) {
  return (
    <div className="lantern-bubble-row">
      {items.map((item) => (
        <span key={item.id} className="inline-flex items-center">
          <button
            type="button"
            className="lantern-bubble-btn"
            aria-label={item.label}
            aria-pressed={item.active}
            data-active={item.active ? "true" : undefined}
            data-align={item.dataAlign}
            title={item.title ?? item.label}
            onMouseDown={keepSelection}
            onClick={item.onClick}
          >
            {item.icon}
          </button>
          {item.dividerAfter ? (
            <span className="lantern-toolbar-divider" aria-hidden="true" />
          ) : null}
        </span>
      ))}
    </div>
  );
}

export function EditorBubbleMenu({ editor }: EditorBubbleMenuProps) {
  const [isSmallScreen, setIsSmallScreen] = useState<boolean>(readIsSmallScreen);
  const [hasMobileSelection, setHasMobileSelection] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [, setSelectionTick] = useState(0);

  const isSmallScreenRef = useRef(isSmallScreen);
  const linkOpenRef = useRef(linkOpen);
  const linkInputRef = useRef<HTMLInputElement | null>(null);

  isSmallScreenRef.current = isSmallScreen;
  linkOpenRef.current = linkOpen;

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(SMALL_SCREEN_QUERY);
    const onChange = (event: MediaQueryListEvent): void => setIsSmallScreen(event.matches);
    setIsSmallScreen(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!editor) return;
    const syncSelection = (): void => {
      const { from, to, empty } = editor.state.selection;
      const textSelected =
        !empty && editor.state.doc.textBetween(from, to).trim().length > 0;
      setHasMobileSelection(textSelected);
      if (textSelected || linkOpenRef.current) {
        setSelectionTick((tick) => (tick + 1) % 10000);
      }
      if (!textSelected && !linkOpenRef.current) {
        setLinkOpen(false);
        setLinkError(null);
      }
    };

    syncSelection();
    editor.on("selectionUpdate", syncSelection);
    editor.on("transaction", syncSelection);
    return () => {
      editor.off("selectionUpdate", syncSelection);
      editor.off("transaction", syncSelection);
    };
  }, [editor]);

  useEffect(() => {
    if (linkOpen) {
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
    }
  }, [linkOpen]);

  if (!editor) return null;

  const linkActive = editor.isActive("link");
  const currentAlign = getCurrentAlignment(editor);
  const nextAlign = getNextAlignment(currentAlign);

  function openLinkInput(): void {
    if (!editor) return;
    const existingHref = editor.getAttributes("link").href;
    setLinkUrl(typeof existingHref === "string" ? existingHref : "");
    setLinkError(null);
    setLinkOpen(true);
  }

  function closeLinkInput(): void {
    setLinkOpen(false);
    setLinkError(null);
    editor?.commands.focus();
  }

  function applyLink(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!editor) return;
    const result = normalizeLinkUrl(linkUrl);
    if (!result.valid) {
      setLinkError(result.error);
      return;
    }
    if (result.url.length === 0) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: result.url }).run();
    }
    setLinkOpen(false);
    setLinkError(null);
  }

  function removeLink(): void {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
    setLinkError(null);
  }

  function handleLinkKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Escape") {
      event.preventDefault();
      closeLinkInput();
    }
  }

  const blockRow: BubbleButtonItem[] = [
    {
      id: "paragraph", label: "Paragraph", title: "Normal paragraph",
      active: editor.isActive("paragraph") && !editor.isActive("heading"),
      onClick: () => editor.chain().focus().setParagraph().run(),
      icon: <Type size={15} aria-hidden="true" />,
    },
    {
      id: "h1", label: "Heading 1", active: editor.isActive("heading", { level: 1 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      icon: <Heading1 size={15} aria-hidden="true" />, dividerAfter: true,
    },
    {
      id: "align-cycle", label: `Text alignment: ${currentAlign}`,
      title: `Align ${currentAlign} (click for ${nextAlign})`,
      active: currentAlign !== "left", dataAlign: currentAlign,
      onClick: () => editor.chain().focus().setTextAlign(nextAlign).run(),
      icon: renderAlignmentIcon(currentAlign), dividerAfter: true,
    },
    {
      id: "bullet-list", label: "Bullet list", active: editor.isActive("bulletList"),
      onClick: () => editor.chain().focus().toggleBulletList().run(),
      icon: <List size={15} aria-hidden="true" />,
    },
    {
      id: "ordered-list", label: "Numbered list", active: editor.isActive("orderedList"),
      onClick: () => editor.chain().focus().toggleOrderedList().run(),
      icon: <ListOrdered size={15} aria-hidden="true" />,
    },
    {
      id: "quote", label: "Blockquote", active: editor.isActive("blockquote"),
      onClick: () => editor.chain().focus().toggleBlockquote().run(),
      icon: <Quote size={15} aria-hidden="true" />,
    },
    {
      id: "code", label: "Code", title: "Inline code", active: editor.isActive("code"),
      onClick: () => editor.chain().focus().toggleCode().run(),
      icon: <Code size={15} aria-hidden="true" />,
    },
  ];

  const inlineRow: BubbleButtonItem[] = [
    {
      id: "bold", label: "Bold", title: "Bold (Ctrl+B)", active: editor.isActive("bold"),
      onClick: () => editor.chain().focus().toggleBold().run(),
      icon: <Bold size={15} aria-hidden="true" />,
    },
    {
      id: "italic", label: "Italic", title: "Italic (Ctrl+I)", active: editor.isActive("italic"),
      onClick: () => editor.chain().focus().toggleItalic().run(),
      icon: <Italic size={15} aria-hidden="true" />,
    },
    {
      id: "underline", label: "Underline", title: "Underline (Ctrl+U)",
      active: editor.isActive("underline"),
      onClick: () => editor.chain().focus().toggleUnderline().run(),
      icon: <Underline size={15} aria-hidden="true" />,
    },
    {
      id: "strike", label: "Strikethrough", active: editor.isActive("strike"),
      onClick: () => editor.chain().focus().toggleStrike().run(),
      icon: <Strikethrough size={15} aria-hidden="true" />, dividerAfter: true,
    },
    {
      id: "clear", label: "Clear formatting",
      onClick: () => editor.chain().focus().unsetAllMarks().clearNodes().run(),
      icon: <RemoveFormatting size={15} aria-hidden="true" />,
    },
    {
      id: "link", label: "Link", title: "Add or edit link", active: linkActive,
      onClick: openLinkInput, icon: <Link size={15} aria-hidden="true" />,
    },
    {
      id: "highlight", label: "Highlight", active: editor.isActive("highlight"),
      onClick: () => editor.chain().focus().toggleHighlight().run(),
      icon: <Highlighter size={15} aria-hidden="true" />,
    },
  ];

  const menuControls = linkOpen ? (
    <form
      className="flex flex-wrap items-center gap-1.5 px-1 py-0.5"
      data-testid="bubble-link-form"
      onSubmit={applyLink}
    >
      <input
        ref={linkInputRef}
        type="text"
        inputMode="url"
        className="lantern-link-input"
        aria-label="Selection link URL"
        placeholder="https://example.com"
        value={linkUrl}
        onChange={(event) => {
          setLinkUrl(event.target.value);
          if (linkError) setLinkError(null);
        }}
        onKeyDown={handleLinkKeyDown}
      />
      <button type="submit" className="lantern-bubble-btn" aria-label="Apply link" title="Apply link">
        <Check size={15} aria-hidden="true" />
      </button>
      {linkActive ? (
        <button type="button" className="lantern-bubble-btn" onClick={removeLink}>
          Remove
        </button>
      ) : null}
      <button
        type="button"
        className="lantern-bubble-btn"
        aria-label="Close link input"
        title="Cancel"
        onClick={closeLinkInput}
      >
        <X size={15} aria-hidden="true" />
      </button>
      {linkError ? (
        <p className="lantern-link-error" role="alert">
          {linkError}
        </p>
      ) : null}
    </form>
  ) : (
    <>
      <BubbleRow items={blockRow} />
      <div className="lantern-bubble-row-divider" aria-hidden="true" />
      <BubbleRow items={inlineRow} />
    </>
  );

  return (
    <>
      <BubbleMenu
        editor={editor}
        tippyOptions={{
          duration: 140,
          placement: "top",
          offset: [0, 10],
          maxWidth: "calc(100vw - 24px)",
        }}
        shouldShow={({ state, from, to }) => {
          if (isSmallScreenRef.current) return false;
          if (linkOpenRef.current) return true;
          if (!editor.isEditable || state.selection.empty) return false;
          return state.doc.textBetween(from, to).trim().length > 0;
        }}
      >
        <div
          role="toolbar"
          aria-label="Selection formatting"
          className="lantern-bubble-menu lantern-bubble-tworow lantern-no-print"
          data-testid={isSmallScreen ? undefined : "editor-bubble-menu"}
          data-variant="floating"
        >
          {menuControls}
        </div>
      </BubbleMenu>

      {isSmallScreen && (hasMobileSelection || linkOpen) ? (
        <div
          role="toolbar"
          aria-label="Selection formatting"
          className="lantern-bubble-mobile-bar lantern-bubble-dark lantern-no-print"
          data-testid="editor-bubble-menu"
          data-variant="bottom-bar"
        >
          {menuControls}
        </div>
      ) : null}
    </>
  );
}
