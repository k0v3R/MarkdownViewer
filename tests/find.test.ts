import { describe, expect, it } from "vitest";
import { findNextMatch, formatDateTime, replaceAllMatches } from "../src/lib/find";
import { makeUrlTransform, pathFromPseudoUrl } from "../src/lib/links";

describe("findNextMatch", () => {
  const text = "alpha Beta gamma beta delta";

  it("finds forward matches honoring case", () => {
    // Case-sensitive "beta" skips "Beta" at 6 and matches at 17.
    expect(findNextMatch(text, { query: "beta", matchCase: true, wrap: false, direction: "down" }, 0)).toEqual([17, 21]);
    expect(findNextMatch(text, { query: "Beta", matchCase: true, wrap: false, direction: "down" }, 0)).toEqual([6, 10]);
    expect(findNextMatch(text, { query: "beta", matchCase: false, wrap: false, direction: "down" }, 0)).toEqual([6, 10]);
  });

  it("continues from the caret and wraps around", () => {
    const opts = { query: "beta", matchCase: false, wrap: true, direction: "down" as const };
    expect(findNextMatch(text, opts, 10)).toEqual([17, 21]);
    expect(findNextMatch(text, { ...opts, wrap: false }, 21)).toBeNull();
    // Wrapped search restarts at the top.
    expect(findNextMatch(text, opts, 21)).toEqual([6, 10]);
  });

  it("searches upward", () => {
    const opts = { query: "beta", matchCase: false, wrap: false, direction: "up" as const };
    expect(findNextMatch(text, opts, 17)).toEqual([6, 10]);
    expect(findNextMatch(text, opts, 6)).toBeNull();
    expect(findNextMatch(text, { ...opts, wrap: true }, 6)).toEqual([17, 21]);
  });

  it("handles empty queries", () => {
    expect(findNextMatch(text, { query: "", matchCase: false, wrap: true, direction: "down" }, 0)).toBeNull();
  });
});

describe("findNextMatch after a replace", () => {
  // Contract for the replace-as-you-go flow: the next search and the next
  // selection must be computed against the text AFTER the replacement, with
  // the caret at start + replacement.length.
  it("selects the real next match when lengths differ", () => {
    const before = "beta beta";
    const [start, end] = [0, 4];
    const replacement = "X";
    const after = before.slice(0, start) + replacement + before.slice(end);
    expect(after).toBe("X beta");
    const caret = start + replacement.length; // 1
    expect(
      findNextMatch(after, { query: "beta", matchCase: false, wrap: false, direction: "down" }, caret),
    ).toEqual([2, 6]);
  });

  it("searches upward in the replaced text", () => {
    const before = "beta foo beta bar";
    const replacement = "longer-replacement";
    const after = before.slice(0, 9) + replacement + before.slice(13);
    expect(after).toBe("beta foo longer-replacement bar");
    const caret = 9 + replacement.length;
    expect(
      findNextMatch(after, { query: "beta", matchCase: false, wrap: false, direction: "up" }, caret),
    ).toEqual([0, 4]);
  });
});

describe("replaceAllMatches", () => {
  it("replaces all occurrences with case folding", () => {
    const { text, count } = replaceAllMatches("aBc Abc ABC", "abc", "X", false);
    expect(text).toBe("X X X");
    expect(count).toBe(3);
    expect(replaceAllMatches("aBc Abc", "ABC", "X", true).count).toBe(0);
  });

  it("treats the query literally", () => {
    const { text, count } = replaceAllMatches("a.b aXb", ".", ",", false);
    expect(text).toBe("a,b aXb");
    expect(count).toBe(1);
  });
});

describe("formatDateTime", () => {
  it("formats classic Notepad time date", () => {
    expect(formatDateTime(new Date(2026, 10, 24, 9, 5))).toBe("09:05 24.11.2026");
  });
});

describe("makeUrlTransform", () => {
  const transform = makeUrlTransform("D:\\notes");

  it("passes remote and data URLs through", () => {
    expect(transform("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(transform("mailto:a@b.c")).toBe("mailto:a@b.c");
    expect(transform("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
  });

  it("resolves relative images to mdimg URLs", () => {
    const url = transform("img/pic.png");
    expect(url?.startsWith("mdimg://local/D%3A/notes/img/pic.png")).toBe(true);
    expect(pathFromPseudoUrl(url ?? "")).toBe("D:/notes/img/pic.png");
  });

  it("converts local document links to mdfile URLs", () => {
    const url = transform("other.md");
    expect(url?.startsWith("mdfile://local/")).toBe(true);
    expect(pathFromPseudoUrl(url ?? "")).toBe("D:/notes/other.md");
  });

  it("converts file:// URLs to local paths", () => {
    const url = transform("file:///D:/notes/pic.png");
    expect(pathFromPseudoUrl(url ?? "")).toBe("D:/notes/pic.png");
  });

  it("keeps anchors", () => {
    expect(transform("#section")).toBe("#section");
  });
});
