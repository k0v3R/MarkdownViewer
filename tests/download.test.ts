import { describe, expect, it } from "vitest";
import { imageDownloadName } from "../src/lib/download";

describe("imageDownloadName", () => {
  it("keeps an alt name that already has an extension", () => {
    expect(imageDownloadName("diagram.png", "mdimg://local/C%3A/x.svg", 0)).toBe(
      "diagram.png",
    );
  });

  it("adds the source extension to a plain alt", () => {
    expect(
      imageDownloadName("Blue sample", "mdimg://local/C%3A%5Cdocs%5Cpic.svg", 0),
    ).toBe("Blue sample.svg");
  });

  it("falls back to the source file name", () => {
    expect(imageDownloadName("", "mdimg://local/C%3A%5Cdocs%5Cphoto.JPG", 2)).toBe(
      "photo.JPG",
    );
    expect(imageDownloadName("", "https://example.com/a/pic.png?v=2", 0)).toBe(
      "pic.png",
    );
  });

  it("uses a numbered fallback when nothing is available", () => {
    expect(imageDownloadName("", "", 2)).toBe("image-3.png");
  });

  it("strips characters Windows cannot store", () => {
    expect(imageDownloadName("a/b:c", "https://x/y.png", 0)).toBe("a-b-c.png");
  });
});
