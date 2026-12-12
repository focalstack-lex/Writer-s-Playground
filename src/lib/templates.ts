// =============================================
// templates.ts - Pure starter document templates for all six writing modes
// =============================================
import type { JSONContent } from "@tiptap/react";
import type { WritingMode } from "@/types/lantern";
import type { ScreenplayElementType } from "@/components/editor/extensions/screenplay";

export interface ModeTemplate {
  title: string;
  contentJSON: JSONContent;
}

function headingNode(level: 1 | 2 | 3, text: string): JSONContent {
  return {
    type: "heading",
    attrs: { level },
    content: [{ type: "text", text }],
  };
}

function paragraphNode(text?: string): JSONContent {
  if (!text) {
    return { type: "paragraph" };
  }
  return {
    type: "paragraph",
    content: [{ type: "text", text }],
  };
}

function screenplayParagraph(
  screenplayType: ScreenplayElementType,
  text: string,
): JSONContent {
  return {
    type: "paragraph",
    attrs: { screenplayType },
    content: [{ type: "text", text }],
  };
}

/**
 * Format a date into a calm, readable heading for journal entries.
 */
export function formatJournalDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Return a fresh empty TipTap document payload.
 */
export function getBlankDocumentContent(): JSONContent {
  return {
    type: "doc",
    content: [{ type: "paragraph" }],
  };
}

/**
 * Build a pure starter template for the requested writing mode.
 */
export function getModeTemplate(
  mode: WritingMode,
  date: Date = new Date(),
): ModeTemplate {
  switch (mode) {
    case "fiction":
      return {
        title: "Chapter One",
        contentJSON: {
          type: "doc",
          content: [
            headingNode(1, "Chapter One"),
            paragraphNode(
              "Begin where the lantern light first touches the room, and let the first detail carry the scene.",
            ),
          ],
        },
      };

    case "essay":
      return {
        title: "Untitled Essay",
        contentJSON: {
          type: "doc",
          content: [
            headingNode(1, "Untitled Essay"),
            headingNode(2, "A brief subtitle framing the question"),
            paragraphNode(
              "State your central thesis or guiding idea here, then unfold it one clear paragraph at a time.",
            ),
          ],
        },
      };

    case "poem":
      return {
        title: "Untitled Poem",
        contentJSON: {
          type: "doc",
          content: [
            headingNode(1, "Untitled Poem"),
            {
              type: "paragraph",
              content: [
                { type: "text", text: "A first line left open to the quiet dark," },
                { type: "hardBreak" },
                { type: "text", text: "a second waiting softly for its echo." },
              ],
            },
          ],
        },
      };

    case "journal": {
      const formattedDate = formatJournalDate(date);
      return {
        title: formattedDate,
        contentJSON: {
          type: "doc",
          content: [
            headingNode(1, formattedDate),
            paragraphNode(
              "Write freely about what stayed with you today, without worrying about polish.",
            ),
          ],
        },
      };
    }

    case "blog":
      return {
        title: "Untitled Post",
        contentJSON: {
          type: "doc",
          content: [
            headingNode(1, "Untitled Post"),
            headingNode(2, "Opening thought"),
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Introduce the idea you want to share and point readers toward a ",
                },
                {
                  type: "text",
                  text: "helpful reference link",
                  marks: [
                    {
                      type: "link",
                      attrs: { href: "https://example.com" },
                    },
                  ],
                },
                { type: "text", text: "." },
              ],
            },
            headingNode(2, "Key takeaway"),
            paragraphNode("Close with one practical reflection your reader can carry away."),
          ],
        },
      };

    case "screenplay":
      return {
        title: "Untitled Script",
        contentJSON: {
          type: "doc",
          content: [
            screenplayParagraph("transition", "FADE IN:"),
            screenplayParagraph("scene-heading", "INT. COFFEE SHOP - NIGHT"),
            screenplayParagraph(
              "action",
              "Rain taps lightly on the front glass. A warm lamp glows above an open notebook in the corner booth.",
            ),
            screenplayParagraph("character", "MAYA"),
            screenplayParagraph(
              "dialogue",
              "I thought you had already closed up for the night.",
            ),
          ],
        },
      };
  }
}
