import { describe, expect, it } from "vitest";
import { isMarkdownPath, TEXT_EXTENSIONS } from "../shared/extensions";

describe("file-type policy", () => {
  it("names the Open-dialog filter extensions", () => {
    expect(TEXT_EXTENSIONS).toEqual(["md", "markdown", "txt", "log", "srt", "nfo"]);
  });

  it("previews markdown extensions (and pathless docs) as markdown", () => {
    expect(isMarkdownPath("notes.md")).toBe(true);
    expect(isMarkdownPath("C:\\docs\\NOTES.MARKDOWN")).toBe(true);
    expect(isMarkdownPath(null)).toBe(true);
  });

  it("previews everything else as plain text", () => {
    expect(isMarkdownPath("notes.txt")).toBe(false);
    expect(isMarkdownPath("server.log")).toBe(false);
    expect(isMarkdownPath("episode.SRT")).toBe(false);
    expect(isMarkdownPath("release.nfo")).toBe(false);
    expect(isMarkdownPath("README")).toBe(false);
    expect(isMarkdownPath("image.png")).toBe(false);
  });
});
