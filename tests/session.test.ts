import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  defaultSession,
  loadSessionSync,
  mergeSession,
  mergeSessionPatch,
  saveSessionSync,
} from "../electron/main/session";

describe("session", () => {
  it("returns defaults for missing or corrupted files", () => {
    const dir = mkdtempSync(join(tmpdir(), "markdown-viewer-test-"));
    try {
      const file = join(dir, "session.json");
      expect(loadSessionSync(file)).toEqual(defaultSession());
      writeFileSync(file, "{not json");
      expect(loadSessionSync(file)).toEqual(defaultSession());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("merges stored values and drops malformed ones", () => {
    const session = mergeSession({
      window: { x: 10, y: 20, width: 800, height: 600 },
      maximized: true,
      theme: "dark",
      wordWrap: false,
      statusBar: false,
      zoomFactor: 1.44,
      lastFile: "C:\\notes\\readme.md",
      junk: "ignored",
    });
    expect(session).toEqual({
      window: { x: 10, y: 20, width: 800, height: 600 },
      maximized: true,
      theme: "dark",
      wordWrap: false,
      statusBar: false,
      zoomFactor: 1.44,
      lastFile: "C:\\notes\\readme.md",
      recentFiles: [],
    });
  });

  it("sanitizes the recent-files list", () => {
    // Dedupe keeps the first occurrence (newest); junk entries are dropped.
    const session = mergeSession({
      recentFiles: ["C:\\a.md", 42, "C:\\a.md", "", "C:\\b.md"],
    });
    expect(session.recentFiles).toEqual(["C:\\a.md", "C:\\b.md"]);
    expect(mergeSession({ recentFiles: "nope" }).recentFiles).toEqual([]);
    expect(mergeSession({}).recentFiles).toEqual([]);
    const many = Array.from({ length: 15 }, (_, i) => `C:\\f${i}.md`);
    expect(mergeSession({ recentFiles: many }).recentFiles).toEqual(many.slice(0, 10));
  });

  it("normalizes invalid theme and clamps zoom", () => {
    const session = mergeSession({ theme: "neon", zoomFactor: 99 });
    expect(session.theme).toBe("system");
    expect(session.zoomFactor).toBe(3);
    expect(mergeSession({ zoomFactor: 0.1 }).zoomFactor).toBe(0.5);
    expect(mergeSession({ window: "nope" }).window).toBeNull();
  });

  it("saves and loads atomically", () => {
    const dir = mkdtempSync(join(tmpdir(), "markdown-viewer-test-"));
    try {
      const file = join(dir, "nested", "session.json");
      const session = { ...defaultSession(), theme: "light" as const, lastFile: null };
      saveSessionSync(file, session);
      expect(loadSessionSync(file)).toEqual(session);
      expect(readFileSync(file, "utf8")).toContain('"theme": "light"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("mergeSessionPatch", () => {
  it("applies only the renderer-settable keys", () => {
    const base = { ...defaultSession(), zoomFactor: 1.5 };
    const merged = mergeSessionPatch(base, {
      lastFile: "C:\\notes\\a.md",
      wordWrap: false,
      statusBar: false,
      theme: "dark",
    });
    expect(merged.lastFile).toBe("C:\\notes\\a.md");
    expect(merged.wordWrap).toBe(false);
    expect(merged.statusBar).toBe(false);
    expect(merged.theme).toBe("dark");
    expect(merged.zoomFactor).toBe(1.5);
  });

  it("drops hostile or malformed fields instead of writing them", () => {
    const base = defaultSession();
    const merged = mergeSessionPatch(base, {
      zoomFactor: 99,
      window: { x: 1, y: 1, width: 100, height: 100 },
      maximized: true,
      theme: "neon",
      wordWrap: "yes",
      lastFile: 42,
      junk: "ignored",
    });
    expect(merged).toEqual(base);
  });

  it("accepts lastFile null (clear the hint)", () => {
    const base = { ...defaultSession(), lastFile: "C:\\notes\\a.md" };
    expect(mergeSessionPatch(base, { lastFile: null }).lastFile).toBeNull();
  });

  it("never lets the renderer write the recent-files list", () => {
    const base = { ...defaultSession(), recentFiles: ["C:\\a.md"] };
    const merged = mergeSessionPatch(base, {
      recentFiles: ["C:\\evil.md"],
      lastFile: "C:\\b.md",
    });
    expect(merged.recentFiles).toEqual(["C:\\a.md"]);
    expect(merged.lastFile).toBe("C:\\b.md");
  });
});
