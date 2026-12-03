/** Pure conflict-resolution policy shared by the renderer's open/save flows. */

export type OpenConflict =
  /** No tab holds the path — open it (renderer decides blank-tab replacement). */
  | { action: "open" }
  /** A clean tab holds the path — replace its buffer with the disk content. */
  | { action: "reload" }
  /** A dirty tab holds the path — ask save / discard / cancel before touching it. */
  | { action: "confirm-reload" }
  /** Duplicate request while a read for this path is already in flight. */
  | { action: "ignored" };

export interface OpenConflictInput {
  tabFound: boolean;
  tabDirty: boolean;
  inFlight: boolean;
}

export function resolveOpenConflict(input: OpenConflictInput): OpenConflict {
  if (input.inFlight) return { action: "ignored" };
  if (!input.tabFound) return { action: "open" };
  if (input.tabDirty) return { action: "confirm-reload" };
  return { action: "reload" };
}

export type SaveConflict =
  | { action: "write" }
  /** Disk content changed since the document's recorded state — ask before overwriting. */
  | { action: "confirm-overwrite" };

export interface SaveConflictInput {
  hasPath: boolean;
  /** Disk mtime recorded when the document was loaded or last saved; null when unknown. */
  savedMtimeMs: number | null;
  /** Disk size recorded alongside the mtime; null when unknown. */
  savedSize: number | null;
  /** Current disk mtime at save time; null when the file does not exist. */
  diskMtimeMs: number | null;
  /** Current disk size at save time; null when the file does not exist. */
  diskSize: number | null;
}

export function resolveSaveConflict(input: SaveConflictInput): SaveConflict {
  if (!input.hasPath) return { action: "write" };
  // No trustworthy baseline was recorded (e.g. a stat failed earlier):
  // claiming an external change would only produce a false prompt.
  if (input.savedMtimeMs === null) return { action: "write" };
  if (input.savedMtimeMs === input.diskMtimeMs && input.savedSize === input.diskSize) {
    return { action: "write" };
  }
  return { action: "confirm-overwrite" };
}
