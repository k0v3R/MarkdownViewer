import { randomUUID } from "node:crypto";
import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname } from "node:path";
import {
  applyEol,
  decodeBytes,
  detectEol,
  encodeBytes,
  ENCODING_LABELS,
  looksLikeText,
  normalizeEol,
} from "@shared/text";
import type { EncodingKind, FileEncoding, LoadedFile } from "@shared/types";

/** Reading anything larger into the UI would freeze the window and IPC. */
const MAX_READ_BYTES = 50 * 1024 * 1024;

/** How many leading bytes the text sniff examines. */
const SNIFF_BYTES = 8 * 1024;

export { ENCODING_LABELS, lineColAt, countWords } from "@shared/text";

/**
 * Content gate for opening: reads only the first bytes, so a multi-gigabyte
 * archive is rejected without loading it. Never call statSync here first —
 * fstat on the opened handle avoids the file changing between the two calls.
 */
export function isProbablyTextFileSync(path: string): boolean {
  const fd = openSync(path, "r");
  try {
    const stats = fstatSync(fd);
    if (!stats.isFile()) return false;
    const head = Buffer.alloc(Math.min(SNIFF_BYTES, stats.size));
    if (head.length === 0) return true; // Empty files are text.
    const read = readSync(fd, head, 0, head.length, 0);
    return looksLikeText(head.subarray(0, read));
  } finally {
    closeSync(fd);
  }
}

export function readTextFileSync(path: string): LoadedFile & { size: number } {
  const stats = statSync(path);
  if (!stats.isFile()) {
    throw new Error("Folders cannot be opened.");
  }
  // Sniff before the size cap: a 4 GB zip should report "not text", not "too large".
  if (!isProbablyTextFileSync(path)) {
    throw new Error("This file does not appear to be a text file.");
  }
  if (stats.size > MAX_READ_BYTES) {
    const sizeMb = Math.round(stats.size / (1024 * 1024));
    throw new Error(
      `File is too large to open (${sizeMb} MB; the limit is ${MAX_READ_BYTES / (1024 * 1024)} MB).`,
    );
  }
  const buffer = readFileSync(path);
  const { text: raw, encoding } = decodeBytes(buffer);
  return {
    path,
    text: normalizeEol(raw),
    encoding,
    eol: detectEol(raw),
    size: buffer.length,
    mtimeMs: stats.mtimeMs,
  };
}

export function writeTextFileSync(
  path: string,
  text: string,
  options: FileEncoding & { createParents?: boolean },
): void {
  // Atomic replace: write a sibling temp file, then rename over the target.
  // A failure mid-write leaves the previous version of the document intact.
  const bytes = encodeBytes(applyEol(text, options.eol), options.encoding);
  try {
    if (options.createParents) {
      mkdirSync(dirname(path), { recursive: true });
    }
    const tmp = `${path}.${randomUUID().slice(0, 8)}.tmp`;
    try {
      writeFileSync(tmp, bytes);
      renameSync(tmp, path);
    } catch (error) {
      try {
        unlinkSync(tmp);
      } catch {
        // The temp file may not exist; nothing to clean up.
      }
      throw error;
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Saving "${basename(path)}" failed: ${reason}`);
  }
}

export function encodingLabel(encoding: EncodingKind): string {
  return ENCODING_LABELS[encoding];
}
