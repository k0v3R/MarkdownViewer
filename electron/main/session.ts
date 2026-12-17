import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { AppSession, ThemeSetting } from "@shared/types";
import { sameWindowsPath } from "@shared/paths";

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;

/** Maximum entries in the File → Open Recent list. */
export const RECENT_FILES_MAX = 10;

export function defaultSession(): AppSession {
  return {
    window: null,
    maximized: false,
    theme: "system",
    wordWrap: true,
    statusBar: true,
    zoomFactor: 1,
    lastFile: null,
    recentFiles: [],
  };
}

function asTheme(value: unknown): ThemeSetting {
  return value === "light" || value === "dark" ? value : "system";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Merge stored JSON into a valid session, dropping anything malformed. */
export function mergeSession(stored: unknown): AppSession {
  const session = defaultSession();
  if (typeof stored !== "object" || stored === null) return session;
  const raw = stored as Record<string, unknown>;
  if (typeof raw.window === "object" && raw.window !== null) {
    const win = raw.window as Record<string, unknown>;
    const values = [win.x, win.y, win.width, win.height];
    if (values.every((n) => typeof n === "number" && Number.isFinite(n))) {
      session.window = {
        x: win.x as number,
        y: win.y as number,
        width: win.width as number,
        height: win.height as number,
      };
    }
  }
  if (typeof raw.maximized === "boolean") session.maximized = raw.maximized;
  session.theme = asTheme(raw.theme);
  if (typeof raw.wordWrap === "boolean") session.wordWrap = raw.wordWrap;
  if (typeof raw.statusBar === "boolean") session.statusBar = raw.statusBar;
  if (typeof raw.zoomFactor === "number" && Number.isFinite(raw.zoomFactor)) {
    session.zoomFactor = clamp(raw.zoomFactor, ZOOM_MIN, ZOOM_MAX);
  }
  if (typeof raw.lastFile === "string" || raw.lastFile === null) {
    session.lastFile = (raw.lastFile as string | null) ?? null;
  }
  if (Array.isArray(raw.recentFiles)) {
    // Strings only, deduped (first occurrence wins = newest), capped. Dedupe
    // on Windows path identity while keeping the original spelling for
    // display: NTFS is case-insensitive and accepts both separators.
    const entries: string[] = [];
    for (const entry of raw.recentFiles) {
      if (typeof entry !== "string" || entry.length === 0) continue;
      if (entries.some((kept) => sameWindowsPath(kept, entry))) continue;
      entries.push(entry);
    }
    session.recentFiles = entries.slice(0, RECENT_FILES_MAX);
  }
  return session;
}

/**
 * Allowlist apply of a renderer session patch: only the keys the renderer is
 * allowed to set (last file, word wrap, status bar, theme), each validated.
 * Anything else in the patch is dropped.
 */
export function mergeSessionPatch(session: AppSession, patch: unknown): AppSession {
  if (typeof patch !== "object" || patch === null) return session;
  const raw = patch as Record<string, unknown>;
  const next = { ...session };
  if (typeof raw.lastFile === "string" || raw.lastFile === null) {
    next.lastFile = (raw.lastFile as string | null) ?? null;
  }
  if (typeof raw.wordWrap === "boolean") next.wordWrap = raw.wordWrap;
  if (typeof raw.statusBar === "boolean") next.statusBar = raw.statusBar;
  if (raw.theme === "light" || raw.theme === "dark" || raw.theme === "system") {
    next.theme = raw.theme;
  }
  return next;
}

export function loadSessionSync(file: string): AppSession {
  try {
    if (!existsSync(file)) return defaultSession();
    return mergeSession(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return defaultSession();
  }
}

export function saveSessionSync(file: string, session: AppSession): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(session, null, 2), "utf8");
    renameSync(tmp, file);
  } catch {
    // Session persistence is best-effort; never crash the app over it.
  }
}
