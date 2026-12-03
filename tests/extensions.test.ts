import { describe, expect, it } from "vitest";
import { isOpenablePath, OPENABLE_EXTENSIONS } from "../shared/extensions";

describe("openable extension allowlist", () => {
  it("is one shared list of md/markdown/txt", () => {
    expect(OPENABLE_EXTENSIONS).toEqual(["md", "markdown", "txt"]);
  });

  it("accepts the openable extensions case-insensitively", () => {
    expect(isOpenablePath("notes.md")).toBe(true);
    expect(isOpenablePath("C:\\docs\\NOTES.TXT")).toBe(true);
    expect(isOpenablePath("README.markdown")).toBe(true);
  });

  it("rejects other extensions and extension-less names", () => {
    expect(isOpenablePath("image.png")).toBe(false);
    expect(isOpenablePath("script.ps1")).toBe(false);
    expect(isOpenablePath("README")).toBe(false);
  });
});
