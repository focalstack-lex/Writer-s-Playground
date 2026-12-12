// =============================================
// EditorToolbar.tsx - Google Docs-style compact formatting toolbar
// =============================================
import { useEffect, useRef, useState } from "react";
import type {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from "react";
import type { Editor } from "@tiptap/react";
import {
  Bold,
  Check,
  Code,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  X,
} from "@/components/ui/icons";

export interface EditorToolbarProps {
  editor: Editor | null;
}

type ParagraphStyleValue = "paragraph" | "h1" | "h2" | "h3";

export interface NormalizedLinkResult {
  valid: boolean;
  url: string;
  error: string | null;
}

const DISALLOWED_PROTOCOL_PATTERN = /^(?:javascript|vbscript|data):/i;
const EXPLICIT_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Validate and normalize a user-entered link URL.
 * Empty input is valid and removes the active link mark.
 */
export function normalizeLinkUrl(raw: string): NormalizedLinkResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: true, url: "", error: null };
  }

  if (DISALLOWED_PROTOCOL_PATTERN.test(trimmed)) {
    return { valid: false, url: "", error: "Use an http, https, or mailto address." };
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return { valid: true, url: trimmed, error: null };
  }

  const candidate = EXPLICIT_SCHEME_PATTERN.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol !== "http:" &&
      parsed.protocol !== "https:" &&
      parsed.protocol !== "mailto:"
    ) {
      return { valid: false, url: "", error: "Use an http, https, or mailto address." };
    }
    return { valid: true, url: parsed.href, error: null };
  } catch (err) {
    void err;
    return {
      valid: false,
      url: "",
      error: "Enter a valid web address such as https://example.com.",
    };
  }
}

function getParagraphStyle(editor: Editor): ParagraphStyleValue {
  if (editor.isActive("heading", { level: 1 })) return "h1";
  if (editor.isActive("heading", { level: 2 })) return "h2";
  if (editor.isActive("heading", { level: 3 })) return "h3";
  return "paragraph";
}

function keepEditorSelection(event: MouseEvent<HTMLButtonElement>): void {
  event.preventDefault();
}

interface ToolbarButtonProps {
  label: string;
  title?: string;
  active?: boolean;
  disabled?: boolean;
  expanded?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ToolbarButton({
  label,
  title,
  active,
  disabled,
  expanded,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className="lantern-toolbar-btn"
      aria-label={label}
      aria-pressed={active}
      aria-expanded={expanded}
      data-active={active ? "true" : undefined}
      title={title ?? label}
      disabled={disabled}
      onMouseDown={keepEditorSelection}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function EditorToolbar({ editor }: EditorToolbarProps) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (linkOpen) {
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
    }
  }, [linkOpen]);

  if (!editor) {
    return null;
  }

  const currentStyle = getParagraphStyle(editor);
  const linkActive = editor.isActive("link");

  function handleStyleChange(event: ChangeEvent<HTMLSelectElement>): void {
    if (!editor) return;
    const value = event.target.value as ParagraphStyleValue;
    if (value === "paragraph") {
      editor.chain().focus().setParagraph().run();
      return;
    }
    const levelMap: Record<"h1" | "h2" | "h3", 1 | 2 | 3> = {
      h1: 1,
      h2: 2,
      h3: 3,
    };
    editor.chain().focus().setHeading({ level: levelMap[value] }).run();
  }

  function toggleLinkPopover(): void {
    if (!editor) return;
    if (linkOpen) {
      setLinkOpen(false);
      setLinkError(null);
      editor.commands.focus();
      return;
    }
    const existingHref = editor.getAttributes("link").href;
    setLinkUrl(typeof existingHref === "string" ? existingHref : "");
    setLinkError(null);
    setLinkOpen(true);
  }

  function closeLinkPopover(): void {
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
      closeLinkPopover();
    }
  }

  return (
    <div className="lantern-toolbar-wrap lantern-no-print" data-testid="editor-toolbar">
      <div
        role="toolbar"
        aria-label="Formatting toolbar"
        className="lantern-toolbar-scroll overflow-x-auto"
      >
        <ToolbarButton
          label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          title="Redo (Ctrl+Y)"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 size={16} aria-hidden="true" />
        </ToolbarButton>

        <span className="lantern-toolbar-divider" aria-hidden="true" />

        <select
          aria-label="Paragraph style"
          title="Paragraph style"
          className="lantern-toolbar-select"
          value={currentStyle}
          onChange={handleStyleChange}
        >
          <option value="paragraph">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>

        <span className="lantern-toolbar-divider" aria-hidden="true" />

        <ToolbarButton
          label="Bold"
          title="Bold (Ctrl+B)"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          title="Italic (Ctrl+I)"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          title="Underline (Ctrl+U)"
          active={editor.isActive("underline")}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={16} aria-hidden="true" />
        </ToolbarButton>

        <span className="lantern-toolbar-divider" aria-hidden="true" />

        <ToolbarButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Blockquote"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Code block"
          active={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <Code size={16} aria-hidden="true" />
        </ToolbarButton>

        <span className="lantern-toolbar-divider" aria-hidden="true" />

        <ToolbarButton
          label="Link"
          title="Insert or edit link"
          active={linkActive || linkOpen}
          expanded={linkOpen}
          onClick={toggleLinkPopover}
        >
          <Link size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Clear formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <RemoveFormatting size={16} aria-hidden="true" />
        </ToolbarButton>
      </div>

      {linkOpen ? (
        <form
          className="lantern-link-popover"
          data-testid="toolbar-link-popover"
          onSubmit={applyLink}
        >
          <input
            ref={linkInputRef}
            type="text"
            inputMode="url"
            className="lantern-link-input"
            aria-label="Link URL"
            placeholder="https://example.com"
            value={linkUrl}
            onChange={(event) => {
              setLinkUrl(event.target.value);
              if (linkError) setLinkError(null);
            }}
            onKeyDown={handleLinkKeyDown}
          />
          <button
            type="submit"
            className="lantern-toolbar-btn"
            aria-label="Apply link"
            title="Apply link"
          >
            <Check size={16} aria-hidden="true" />
          </button>
          {linkActive ? (
            <button type="button" className="lantern-toolbar-btn" onClick={removeLink}>
              Remove
            </button>
          ) : null}
          <button
            type="button"
            className="lantern-toolbar-btn"
            aria-label="Close link popover"
            title="Cancel"
            onClick={closeLinkPopover}
          >
            <X size={16} aria-hidden="true" />
          </button>
          {linkError ? (
            <p className="lantern-link-error" role="alert">
              {linkError}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
