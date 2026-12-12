// =============================================
// wordCount.test.ts - Unit tests for countWords and extractPlainText
// =============================================
import { describe, expect, it } from "vitest";
import type { JSONContent } from "@tiptap/react";
import { countWords, extractPlainText } from "@/lib/wordCount";

describe("countWords", () => {
  it("returns 0 for empty and whitespace-only strings", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("\n\t  \r\n")).toBe(0);
  });

  it("counts standard words separated by spaces, tabs, and newlines", () => {
    expect(countWords("Lantern")).toBe(1);
    expect(countWords("The cabin glowed softly in the night.")).toBe(7);
    expect(countWords("Line one\nLine two\r\n\tLine three")).toBe(6);
  });

  it("treats contractions and hyphenated words as single words", () => {
    expect(countWords("It's a well-known fact we shouldn't forget.")).toBe(7);
  });

  it("ignores punctuation-only tokens such as scene breaks", () => {
    expect(countWords("***")).toBe(0);
    expect(countWords("---")).toBe(0);
    expect(countWords("Chapter One\n***\nThe rain began.")).toBe(5);
  });

  it("counts numbers and Unicode accented letters", () => {
    expect(countWords("Cafe resume 1984")).toBe(3);
    expect(countWords("Caf\u00e9 r\u00e9sum\u00e9 na\u00efve")).toBe(3);
  });
});

describe("extractPlainText", () => {
  it("returns empty string for an empty document", () => {
    const emptyDoc: JSONContent = {
      type: "doc",
      content: [{ type: "paragraph" }],
    };
    expect(extractPlainText(emptyDoc)).toBe("");
    expect(countWords(extractPlainText(emptyDoc))).toBe(0);
  });

  it("extracts inline formatted text and hard breaks within a paragraph", () => {
    const doc: JSONContent = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello " },
            { type: "text", marks: [{ type: "bold" }], text: "bright" },
            { type: "text", text: " lantern" },
            { type: "hardBreak" },
            { type: "text", marks: [{ type: "italic" }], text: "second line" },
          ],
        },
      ],
    };

    const text = extractPlainText(doc);
    expect(text).toBe("Hello bright lantern\nsecond line");
    expect(countWords(text)).toBe(5);
  });

  it("separates headings, paragraphs, blockquotes, lists, and code blocks with newlines", () => {
    const doc: JSONContent = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Chapter One" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Opening sentence." }],
        },
        {
          type: "blockquote",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "A quiet quote" }],
            },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "First item" }],
                },
              ],
            },
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Second item" }],
                },
              ],
            },
          ],
        },
        {
          type: "codeBlock",
          content: [{ type: "text", text: "const glow = true;" }],
        },
      ],
    };

    const text = extractPlainText(doc);
    expect(text).toBe(
      "Chapter One\nOpening sentence.\nA quiet quote\nFirst item\nSecond item\nconst glow = true;",
    );
    expect(countWords(text)).toBe(14);
  });

  it("handles horizontal rules cleanly without merging adjacent paragraphs", () => {
    const doc: JSONContent = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Scene one" }],
        },
        { type: "horizontalRule" },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Scene two" }],
        },
      ],
    };

    const text = extractPlainText(doc);
    expect(text).toBe("Scene one\n\nScene two");
    expect(countWords(text)).toBe(4);
  });

  it("handles nested lists cleanly", () => {
    const doc: JSONContent = {
      type: "doc",
      content: [
        {
          type: "orderedList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Parent" }],
                },
                {
                  type: "bulletList",
                  content: [
                    {
                      type: "listItem",
                      content: [
                        {
                          type: "paragraph",
                          content: [{ type: "text", text: "Nested child" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const text = extractPlainText(doc);
    expect(text).toBe("Parent\nNested child");
    expect(countWords(text)).toBe(3);
  });
});
