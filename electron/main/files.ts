import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import {
  applyEol,
  decodeBytes,
  detectEol,
  encodeBytes,
  ENCODING_LABELS,
  normalizeEol,
} from "@shared/text";
import type { EncodingKind, FileEncoding, LoadedFile } from "@shared/types";

/** Reading anything larger into the UI would freeze the window and IPC. */
const MAX_READ_BYTES = 50 * 1024 * 1024;

export { ENCODING_LABELS, lineColAt, countWords } from "@shared/text";

export function readTextFileSync(path: string): LoadedFile & { size: number } {
  const stats = statSync(path);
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
