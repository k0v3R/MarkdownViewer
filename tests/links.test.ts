import { describe, expect, it } from "vitest";
import { makeUrlTransform, pathFromPseudoUrl } from "../src/lib/links";

// pathFromPseudoUrl returns the decoded path with forward slashes; Node and the
// mdimg handler accept either separator.
const DOC_DIR = "C:\\docs\\notes";
const transform = makeUrlTransform(DOC_DIR);

function localPath(url: string | null): string | null {
  return url ? pathFromPseudoUrl(url) : null;
}

describe("makeUrlTransform", () => {
  it("passes supported external schemes through", () => {
    expect(transform("https://example.com/a")).toBe("https://example.com/a");
    expect(transform("mailto:a@b.c")).toBe("mailto:a@b.c");
    expect(transform("tel:+123")).toBe("tel:+123");
    expect(transform("#section")).toBe("#section");
  });

  it("blocks unsafe and protocol-relative URLs", () => {
    expect(transform("javascript:alert(1)")).toBe("");
    expect(transform("vbscript:msgbox(1)")).toBe("");
    expect(transform("//example.com/x.png")).toBe("");
  });

  it("maps relative images to mdimg and drops query/hash", () => {
    const url = transform("img/pic.png?v=2#top");
    expect(url).toMatch(/^mdimg:\/\/local\//);
    expect(localPath(url)).toBe("C:/docs/notes/img/pic.png");
  });

  it("maps relative documents to mdfile and drops fragments", () => {
    const url = transform("other.md#section");
    expect(url).toMatch(/^mdfile:\/\/local\//);
    expect(localPath(url)).toBe("C:/docs/notes/other.md");
  });

  it("decodes percent-encoded paths exactly once", () => {
    expect(localPath(transform("my%20file.md"))).toBe("C:/docs/notes/my file.md");
    expect(localPath(transform("dir/a%2Bb.png"))).toBe(
      "C:/docs/notes/dir/a+b.png",
    );
  });

  it("normalizes dot segments", () => {
    expect(localPath(transform("../img/x.png"))).toBe("C:/docs/img/x.png");
    expect(localPath(transform("./nested/../y.md"))).toBe(
      "C:/docs/notes/y.md",
    );
  });

  it("keeps drive-absolute paths", () => {
    expect(transform("D:/assets/pic.svg")).toMatch(/^mdimg:\/\//);
    expect(localPath(transform("D:/assets/pic.svg"))).toBe("D:/assets/pic.svg");
  });

  it("resolves root-absolute references against the document directory", () => {
    expect(localPath(transform("/assets/pic.png"))).toBe(
      "C:/docs/notes/assets/pic.png",
    );
  });

  it("converts file:// URLs to local pseudo URLs", () => {
    expect(localPath(transform("file:///C:/docs/a%20b.md"))).toBe(
      "C:/docs/a b.md",
    );
    expect(transform("file:///C:/docs/pic.png")).toMatch(/^mdimg:\/\//);
  });

  it("leaves relative URLs untouched without a document directory", () => {
    const preview = makeUrlTransform(null);
    expect(preview("./assets/pic.svg")).toBe("./assets/pic.svg");
    expect(preview("/assets/pic.svg")).toBe("/assets/pic.svg");
  });
});
