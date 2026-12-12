// =============================================
// screenplay.ts - Screenplay element detection rules and TipTap extension
// =============================================
import { Extension } from "@tiptap/react";

export type ScreenplayElementType =
  | "scene-heading"
  | "action"
  | "character"
  | "parenthetical"
  | "dialogue"
  | "transition";

export const SCREENPLAY_ELEMENT_ORDER: readonly ScreenplayElementType[] = [
  "scene-heading",
  "action",
  "character",
  "parenthetical",
  "dialogue",
  "transition",
] as const;

const VALID_ELEMENT_TYPES = new Set<string>(SCREENPLAY_ELEMENT_ORDER);

const SCENE_HEADING_PATTERN = /^(?:INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|I\/E\.)/i;
const TRANSITION_TO_PATTERN = /(?:^|\s)TO:$/i;
const TRANSITION_FADE_PATTERN = /^FADE\s+(?:IN|OUT):$/i;
const LOWERCASE_LETTER_PATTERN = /\p{Ll}/u;
const UPPERCASE_LETTER_PATTERN = /\p{Lu}/gu;
const MAX_CHARACTER_CUE_LENGTH = 36;
const MIN_CHARACTER_CUE_LETTERS = 2;

export function isScreenplayElementType(value: unknown): value is ScreenplayElementType {
  return typeof value === "string" && VALID_ELEMENT_TYPES.has(value);
}

/**
 * Determine the next screenplay element type when pressing Enter at the end of a line.
 */
export function nextElementAfterEnter(
  currentType: ScreenplayElementType,
  currentTextEmpty = false,
): ScreenplayElementType {
  switch (currentType) {
    case "scene-heading":
      return "action";
    case "character":
      return "dialogue";
    case "parenthetical":
      return "dialogue";
    case "dialogue":
      return currentTextEmpty ? "action" : "dialogue";
    case "transition":
      return "scene-heading";
    case "action":
      return "action";
  }
}

/**
 * Detect explicit screenplay formatting cues from the raw text of a line.
 * Returns null when the line does not match an explicit syntax rule.
 */
function detectSyntaxCue(
  lineText: string,
  prevType: ScreenplayElementType | null,
): ScreenplayElementType | null {
  const trimmed = lineText.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (SCENE_HEADING_PATTERN.test(trimmed)) {
    return "scene-heading";
  }

  if (TRANSITION_TO_PATTERN.test(trimmed) || TRANSITION_FADE_PATTERN.test(trimmed)) {
    return "transition";
  }

  if (trimmed.startsWith("(") && (prevType === "character" || prevType === "dialogue")) {
    return "parenthetical";
  }

  const canStartCharacterBlock =
    prevType !== "character" && prevType !== "parenthetical";

  if (
    canStartCharacterBlock &&
    !trimmed.startsWith("(") &&
    trimmed.length <= MAX_CHARACTER_CUE_LENGTH &&
    !LOWERCASE_LETTER_PATTERN.test(trimmed)
  ) {
    const uppercaseMatches = trimmed.match(UPPERCASE_LETTER_PATTERN);
    if (uppercaseMatches && uppercaseMatches.length >= MIN_CHARACTER_CUE_LETTERS) {
      return "character";
    }
  }

  return null;
}

/**
 * Detect the screenplay element type for a line given its text and the previous block's type.
 */
export function detectScreenplayElement(
  lineText: string,
  prevType: ScreenplayElementType | null,
): ScreenplayElementType {
  const cue = detectSyntaxCue(lineText, prevType);
  if (cue !== null) {
    return cue;
  }

  if (prevType === null) {
    return "action";
  }

  return nextElementAfterEnter(prevType, lineText.trim().length === 0);
}

/**
 * Cycle manually through screenplay element types (Tab / Shift+Tab).
 */
export function cycleScreenplayElement(
  current: ScreenplayElementType,
  reverse = false,
): ScreenplayElementType {
  const index = SCREENPLAY_ELEMENT_ORDER.indexOf(current);
  if (index === -1) {
    return "action";
  }

  const count = SCREENPLAY_ELEMENT_ORDER.length;
  const nextIndex = reverse ? (index - 1 + count) % count : (index + 1) % count;
  return SCREENPLAY_ELEMENT_ORDER[nextIndex] ?? "action";
}

export interface ScreenplayExtensionOptions {
  enabled: boolean;
}

export interface ScreenplayExtensionStorage {
  enabled: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    screenplay: {
      setScreenplayElement: (elementType: ScreenplayElementType) => ReturnType;
      cycleScreenplayElement: (reverse?: boolean) => ReturnType;
      setScreenplayEnabled: (enabled: boolean) => ReturnType;
    };
  }
}

export const ScreenplayExtension = Extension.create<
  ScreenplayExtensionOptions,
  ScreenplayExtensionStorage
>({
  name: "screenplay",

  addOptions() {
    return {
      enabled: false,
    };
  },

  addStorage() {
    return {
      enabled: this.options.enabled,
    };
  },

  addGlobalAttributes() {
    const isEnabled = (): boolean =>
      typeof this.storage?.enabled === "boolean"
        ? this.storage.enabled
        : this.options.enabled;

    return [
      {
        types: ["paragraph"],
        attributes: {
          screenplayType: {
            default: null,
            parseHTML: (element: HTMLElement) => {
              const raw = element.getAttribute("data-screenplay-type");
              return isScreenplayElementType(raw) ? raw : null;
            },
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!isEnabled()) {
                return {};
              }
              const raw = attributes.screenplayType;
              if (!isScreenplayElementType(raw)) {
                return {};
              }
              return { "data-screenplay-type": raw };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setScreenplayElement:
        (elementType: ScreenplayElementType) =>
        ({ commands }) => {
          return commands.updateAttributes("paragraph", {
            screenplayType: elementType,
          });
        },

      cycleScreenplayElement:
        (reverse = false) =>
        ({ state, commands }) => {
          const { selection } = state;
          const parent = selection.$from.parent;
          if (parent.type.name !== "paragraph") {
            return false;
          }

          const current: ScreenplayElementType = isScreenplayElementType(
            parent.attrs.screenplayType,
          )
            ? parent.attrs.screenplayType
            : "action";
          const next = cycleScreenplayElement(current, reverse);
          return commands.updateAttributes("paragraph", {
            screenplayType: next,
          });
        },

      setScreenplayEnabled:
        (enabled: boolean) =>
        ({ tr, dispatch }) => {
          this.storage.enabled = enabled;
          if (dispatch) {
            dispatch(tr.setMeta("screenplayEnabled", enabled));
          }
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    const isEnabled = (): boolean =>
      typeof this.storage?.enabled === "boolean"
        ? this.storage.enabled
        : this.options.enabled;

    return {
      Tab: () => {
        if (!isEnabled()) {
          return false;
        }
        return this.editor.commands.cycleScreenplayElement(false);
      },

      "Shift-Tab": () => {
        if (!isEnabled()) {
          return false;
        }
        return this.editor.commands.cycleScreenplayElement(true);
      },

      Enter: () => {
        if (!isEnabled()) {
          return false;
        }

        const { state } = this.editor;
        const { selection } = state;
        if (!selection.empty || selection.$from.depth !== 1) {
          return false;
        }

        const parent = selection.$from.parent;
        if (parent.type.name !== "paragraph") {
          return false;
        }

        const blockIndex = selection.$from.index(0);
        let prevType: ScreenplayElementType | null = null;
        if (blockIndex > 0) {
          const prevNode = state.doc.child(blockIndex - 1);
          if (
            prevNode.type.name === "paragraph" &&
            isScreenplayElementType(prevNode.attrs.screenplayType)
          ) {
            prevType = prevNode.attrs.screenplayType;
          }
        }

        const explicitType: ScreenplayElementType | null = isScreenplayElementType(
          parent.attrs.screenplayType,
        )
          ? parent.attrs.screenplayType
          : null;

        const lineText = parent.textContent;
        const isEmptyLine = lineText.trim().length === 0;

        if (isEmptyLine && explicitType === "dialogue") {
          return this.editor.commands.setScreenplayElement("action");
        }

        const cue = detectSyntaxCue(lineText, prevType);
        const resolvedCurrentType: ScreenplayElementType =
          cue ??
          explicitType ??
          (prevType !== null ? nextElementAfterEnter(prevType, false) : "action");

        const nextType = nextElementAfterEnter(resolvedCurrentType, isEmptyLine);

        return this.editor
          .chain()
          .command(({ tr }) => {
            if (parent.attrs.screenplayType !== resolvedCurrentType) {
              const blockPos = selection.$from.before(1);
              tr.setNodeMarkup(blockPos, undefined, {
                ...parent.attrs,
                screenplayType: resolvedCurrentType,
              });
            }
            return true;
          })
          .splitBlock()
          .updateAttributes("paragraph", { screenplayType: nextType })
          .run();
      },
    };
  },
});
