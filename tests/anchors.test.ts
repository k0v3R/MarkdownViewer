import { describe, expect, it } from "vitest";
import {
  anchorSlugFromHref,
  createSlugRegistry,
  headingSlug,
  textFromHast,
} from "../src/lib/anchors";

describe("headingSlug", () => {
  it("slugifies latin and cyrillic headings", () => {
    expect(headingSlug("Введение")).toBe("введение");
    expect(headingSlug("Hello, World!")).toBe("hello-world");
    expect(headingSlug("C# & F#")).toBe("c-f");
    expect(headingSlug("  spaces   here ")).toBe("spaces-here");
    expect(headingSlug("Подзаголовок 2.1")).toBe("подзаголовок-21");
  });
});

describe("textFromHast", () => {
  it("collects plain text including nested inline nodes", () => {
    expect(textFromHast({ children: [{ type: "text", value: "Введение" }] })).toBe("Введение");
    expect(
      textFromHast({
        children: [
          { type: "text", value: "See " },
          { type: "element", children: [{ type: "text", value: "Docs" }] },
          { type: "text", value: " " },
          { type: "inlineCode", value: "code" },
        ],
      }),
    ).toBe("See Docs code");
  });
});

describe("slug registry (duplicate headings)", () => {
  it("keeps the first slug plain and numbers later duplicates GitHub-style", () => {
    const registry = createSlugRegistry();
    expect(registry.unique("введение", "1:1")).toBe("введение");
    expect(registry.unique("введение", "40:1")).toBe("введение-1");
    expect(registry.unique("введение", "80:1")).toBe("введение-2");
    expect(registry.unique("другой", "90:1")).toBe("другой");
  });

  it("returns the cached slug when the same heading renders again", () => {
    const registry = createSlugRegistry();
    expect(registry.unique("хед", "1:1")).toBe("хед");
    expect(registry.unique("хед", "9:1")).toBe("хед-1");
    // Re-render of the same document (StrictMode/dev double render):
    // the same heading must resolve to the same slug, not consume a new number.
    expect(registry.unique("хед", "1:1")).toBe("хед");
    expect(registry.unique("хед", "9:1")).toBe("хед-1");
  });
});

describe("anchorSlugFromHref", () => {
  it("resolves raw and rewritten anchor hrefs", () => {
    expect(anchorSlugFromHref("#введение")).toBe("введение");
    expect(anchorSlugFromHref("#user-content-введение")).toBe("введение");
    expect(anchorSlugFromHref("#Hello%20World")).toBe("hello-world");
  });

  it("rejects non-anchors and empty anchors", () => {
    expect(anchorSlugFromHref("https://example.com")).toBeNull();
    expect(anchorSlugFromHref("other.md")).toBeNull();
    expect(anchorSlugFromHref("#")).toBeNull();
    expect(anchorSlugFromHref("#!!")).toBeNull();
  });
});
