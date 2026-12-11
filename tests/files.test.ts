import { mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readTextFileSync, writeTextFileSync } from "../electron/main/files";
import { fsFailureState } from "./helpers/fake-fs-state";

vi.mock("node:fs", (importOriginal) =>
  import("./helpers/fake-fs").then((m) => m.build(importOriginal)),
);

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "markdown-viewer-files-"));
  try {
    run(dir);
  } finally {
    fsFailureState.failTmpWrites = false;
    fsFailureState.failRenameTo = null;
    rmSync(dir, { recursive: true, force: true });
  }
}

function tempFileWithContent(dir: string, name: string, content: string): string {
  const file = join(dir, name);
  writeFileSync(file, content);
  return file;
}

function expectNoTmpFiles(dir: string): void {
  const leftovers = readdirSync(dir).filter((entry) => entry.endsWith(".tmp"));
  expect(leftovers).toEqual([]);
}

describe("file IO", () => {
  afterEach(() => {
    fsFailureState.failTmpWrites = false;
    fsFailureState.failRenameTo = null;
  });

  it("replaces file content keeping EOL style", () => {
    withTempDir((dir) => {
      const file = tempFileWithContent(dir, "notes.md", "OLD\r\n");
      writeTextFileSync(file, "new\nlines", { encoding: "utf8", eol: "crlf" });
      expect(readFileSync(file)).toEqual(Buffer.from("new\r\nlines", "utf8"));
      expectNoTmpFiles(dir);
    });
  });

  it("keeps encoding on overwrite (utf16le BOM, UTF-8 BOM)", () => {
    withTempDir((dir) => {
      const utf16 = join(dir, "u16.md");
      writeTextFileSync(utf16, "привет", { encoding: "utf16le", eol: "lf" });
      const utf16Bytes = readFileSync(utf16);
      expect(utf16Bytes.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xfe]));
      expect(readTextFileSync(utf16).text).toBe("привет");

      const bom = tempFileWithContent(dir, "bom.md", "\ufeffold");
      writeTextFileSync(bom, "обновлено", { encoding: "utf8-bom", eol: "crlf" });
      const bomBytes = readFileSync(bom);
      expect(bomBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
      expect(readTextFileSync(bom).text).toBe("обновлено");
      expect(readTextFileSync(bom).encoding).toBe("utf8-bom");
      expectNoTmpFiles(dir);
    });
  });

  it("leaves the previous content intact when the data write fails", () => {
    withTempDir((dir) => {
      const file = tempFileWithContent(dir, "notes.md", "ORIGINAL CONTENT");
      fsFailureState.failTmpWrites = true;
      expect(() =>
        writeTextFileSync(file, "NEW TEXT", { encoding: "utf8", eol: "lf" }),
      ).toThrow(/notes\.md.*failed|failed.*notes\.md/i);
      expect(readFileSync(file, "utf8")).toBe("ORIGINAL CONTENT");
      expectNoTmpFiles(dir);
    });
  });

  it("leaves the previous content intact when the rename fails", () => {
    withTempDir((dir) => {
      const file = tempFileWithContent(dir, "notes.md", "ORIGINAL CONTENT");
      fsFailureState.failRenameTo = file;
      expect(() =>
        writeTextFileSync(file, "NEW TEXT", { encoding: "utf8", eol: "lf" }),
      ).toThrow(/notes\.md.*failed|failed.*notes\.md/i);
      expect(readFileSync(file, "utf8")).toBe("ORIGINAL CONTENT");
      expectNoTmpFiles(dir);
    });
  });

  it("reports disk mtime and detects external modification", () => {
    withTempDir((dir) => {
      const file = tempFileWithContent(dir, "notes.md", "first");
      const loaded = readTextFileSync(file);
      expect(Number.isFinite(loaded.mtimeMs)).toBe(true);
      // Simulate another program rewriting the file.
      writeFileSync(file, "second");
      utimesSync(file, new Date(), new Date(Date.now() + 10_000));
      const current = readTextFileSync(file);
      expect(current.mtimeMs).not.toBe(loaded.mtimeMs);
      expect(current.text).toBe("second");
    });
  });

  it("creates a new file when the target does not exist", () => {
    withTempDir((dir) => {
      const file = join(dir, "fresh.md");
      writeTextFileSync(file, "fresh content\n", { encoding: "utf8", eol: "lf" });
      expect(readFileSync(file, "utf8")).toBe("fresh content\n");
      expectNoTmpFiles(dir);
    });
  });

  it("creates missing parent directories when createParents is set", () => {
    withTempDir((dir) => {
      const file = join(dir, "gone", "deeper", "note.md");
      writeTextFileSync(file, "recreated", { encoding: "utf8", eol: "lf", createParents: true });
      expect(readFileSync(file, "utf8")).toBe("recreated");
      expectNoTmpFiles(join(dir, "gone", "deeper"));
    });
  });

  it("fails with a clear error when the parent is missing and createParents is off", () => {
    withTempDir((dir) => {
      const file = join(dir, "missing", "note.md");
      expect(() => writeTextFileSync(file, "text", { encoding: "utf8", eol: "lf" })).toThrow(
        /note\.md.*failed|failed.*note\.md/i,
      );
      expectNoTmpFiles(dir);
    });
  });

  it("refuses files over the size cap and accepts ones just under it", () => {
    withTempDir((dir) => {
      const huge = join(dir, "huge.md");
      writeFileSync(huge, Buffer.alloc(51 * 1024 * 1024, 0x20)); // 51 MB
      expect(() => readTextFileSync(huge)).toThrow(/too large/i);

      const boundary = join(dir, "boundary.md");
      writeFileSync(boundary, Buffer.alloc(49 * 1024 * 1024, 0x20)); // 49 MB
      const loaded = readTextFileSync(boundary);
      expect(loaded.size).toBe(49 * 1024 * 1024);
      expect(Number.isFinite(loaded.mtimeMs)).toBe(true);
    });
  });

  it("rejects binaries and folders, opens extension-less text", () => {
    withTempDir((dir) => {
      // "MZ\x00\x01" - PE header with a NUL byte, the sniff's binary marker.
      const binary = join(dir, "blob.bin");
      writeFileSync(binary, Buffer.from([0x4d, 0x5a, 0x00, 0x01, 0x02]));
      expect(() => readTextFileSync(binary)).toThrow(/does not appear to be a text file/i);

      expect(() => readTextFileSync(dir)).toThrow(/folders cannot be opened/i);

      const license = tempFileWithContent(dir, "LICENSE", "MIT License\n");
      const loaded = readTextFileSync(license);
      expect(loaded.text).toBe("MIT License\n");
      expect(loaded.encoding).toBe("utf8");
    });
  });
});
