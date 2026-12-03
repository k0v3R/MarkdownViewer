import { describe, expect, it } from "vitest";
import {
  fileIconForLanguage,
  fileIconNameForLanguage,
} from "../src/viewer/fileIcons";

describe("fileIconNameForLanguage", () => {
  it("maps ZCode's default filenames through stems and extensions", () => {
    expect(fileIconNameForLanguage("bash")).toBe("console");
    expect(fileIconNameForLanguage("sh")).toBe("console");
    expect(fileIconNameForLanguage("zsh")).toBe("console");
    expect(fileIconNameForLanguage("ts")).toBe("typescript");
    expect(fileIconNameForLanguage("tsx")).toBe("react_ts");
    expect(fileIconNameForLanguage("jsx")).toBe("react");
    expect(fileIconNameForLanguage("python")).toBe("python");
    expect(fileIconNameForLanguage("sql")).toBe("database");
    // README.md hits the well-known "readme" stem before the .md extension.
    expect(fileIconNameForLanguage("md")).toBe("readme");
    expect(fileIconNameForLanguage("markdown")).toBe("readme");
    expect(fileIconNameForLanguage("yml")).toBe("yaml");
  });

  it("resolves bare language names to same-named material icons", () => {
    expect(fileIconNameForLanguage("powershell")).toBe("powershell");
    expect(fileIconNameForLanguage("cpp")).toBe("cpp");
    expect(fileIconNameForLanguage("c")).toBe("c");
    expect(fileIconNameForLanguage("ruby")).toBe("ruby");
    expect(fileIconNameForLanguage("xml")).toBe("xml");
    expect(fileIconNameForLanguage("diff")).toBe("diff");
    expect(fileIconNameForLanguage("csharp")).toBe("csharp");
  });

  it("requests <ext>.svg when no explicit mapping exists", () => {
    // ZCode returns the extension itself as the icon name; the <img> then 404s
    // and falls back to document.svg (covered in the URL-level tests below).
    expect(fileIconNameForLanguage("text")).toBe("text");
    expect(fileIconNameForLanguage("plaintext")).toBe("plaintext");
    expect(fileIconNameForLanguage("ps1")).toBe("ps1");
    expect(fileIconNameForLanguage("cmd")).toBe("cmd");
    expect(fileIconNameForLanguage("bat")).toBe("bat");
    expect(fileIconNameForLanguage("ini")).toBe("ini");
    expect(fileIconNameForLanguage("dockerfile")).toBe("dockerfile");
    expect(fileIconNameForLanguage("txt")).toBe("document");
  });

  it("treats missing/blank languages as code.txt", () => {
    expect(fileIconNameForLanguage("")).toBe("document");
    expect(fileIconNameForLanguage("   ")).toBe("document");
  });
});

describe("fileIconForLanguage", () => {
  it("uses document.svg when the resolved icon does not exist", () => {
    const documentIcon = fileIconForLanguage("txt");
    expect(fileIconForLanguage("text")).toBe(documentIcon);
    expect(fileIconForLanguage("ps1")).toBe(documentIcon);
    expect(fileIconForLanguage("no-such-language")).toBe(documentIcon);
  });

  it("returns distinct shipped icons where ZCode has them", () => {
    const documentIcon = fileIconForLanguage("txt");
    expect(fileIconForLanguage("powershell")).not.toBe(documentIcon);
    expect(fileIconForLanguage("cpp")).not.toBe(documentIcon);
    expect(fileIconForLanguage("bash")).toBe(fileIconForLanguage("sh"));
  });

  it("never uses the gray outline while document.svg is bundled", () => {
    for (const language of ["text", "powershell", "bash", "md", "cpp"]) {
      expect(fileIconForLanguage(language)).not.toContain("94A3B8");
    }
  });
});
