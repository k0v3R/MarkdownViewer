import { describe, expect, it } from "vitest";
import {
  groupStandaloneImages,
  isImageGalleryChildren,
} from "../src/lib/markdownBlocks";

const img = { type: "element", tagName: "img" };
const text = (value: string) => ({ type: "text", value });
const link = { type: "element", tagName: "a" };

describe("isImageGalleryChildren", () => {
  it("groups two or more images and ignores whitespace text", () => {
    expect(isImageGalleryChildren([img, text("\n"), img])).toBe(true);
    expect(isImageGalleryChildren([img, img, img])).toBe(true);
  });

  it("keeps a paragraph when it has real text", () => {
    expect(isImageGalleryChildren([text("see "), img, img])).toBe(false);
    expect(isImageGalleryChildren([img, text("and"), img])).toBe(false);
  });

  it("needs at least two images", () => {
    expect(isImageGalleryChildren([img])).toBe(false);
    expect(isImageGalleryChildren([])).toBe(false);
  });

  it("does not group linked images", () => {
    expect(isImageGalleryChildren([link, link])).toBe(false);
  });
});

describe("groupStandaloneImages", () => {
  it("joins image-only lines separated by blank lines", () => {
    const source = "![a](a.png)\n\n![b](b.png)\n";
    expect(groupStandaloneImages(source)).toBe("![a](a.png)\n![b](b.png)\n");
  });

  it("keeps non-empty text between images", () => {
    const source = "![a](a.png)\n\ntext\n\n![b](b.png)";
    expect(groupStandaloneImages(source)).toBe(source);
  });

  it("leaves fenced code blocks alone", () => {
    const source = "```text\n![a](a.png)\n\n![b](b.png)\n```";
    expect(groupStandaloneImages(source)).toBe(source);
  });

  it("leaves an isolated image alone", () => {
    const source = "![a](a.png)\n\ntext";
    expect(groupStandaloneImages(source)).toBe(source);
  });
});
