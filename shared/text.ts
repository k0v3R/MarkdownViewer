import type { EolKind, EncodingKind, FileEncoding } from "./types";

const UTF8_BOM = [0xef, 0xbb, 0xbf] as const;
const UTF16LE_BOM = [0xff, 0xfe] as const;
const UTF16BE_BOM = [0xfe, 0xff] as const;

/**
 * Windows-1252 code points for bytes 0x80..0x9F (the range that differs from
 * ISO-8859-1). Unmappable characters are written as "?" like classic Notepad.
 */
const CP1252_HIGH: (number | undefined)[] = [
  0x20ac, 0x81, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021,
  0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x8d, 0x017d, 0x8f,
  0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x9d, 0x017e, 0x0178,
];
const CP1252_REVERSE = new Map<number, number>();
CP1252_HIGH.forEach((code, index) => {
  if (code !== undefined) {
    // Includes the five undefined cp1252 positions (0x81, 0x8D, 0x8F, 0x90,
    // 0x9D): decode keeps them as their own code points, so encode must map
    // them back to the same bytes instead of corrupting the file with "?".
    CP1252_REVERSE.set(code, 0x80 + index);
  }
});

function startsWith(buffer: Uint8Array, offset: number, bytes: readonly number[]): boolean {
  for (let i = 0; i < bytes.length; i += 1) {
    if (buffer[offset + i] !== bytes[i]) return false;
  }
  return true;
}

/** Strict UTF-8 decode: returns null when the buffer is not valid UTF-8. */
export function decodeStrictUtf8(buffer: Buffer): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
}

function decodeUtf16(buffer: Buffer, littleEndian: boolean): string {
  // A truncated (odd-length) body must not throw: swap16 requires a whole
  // number of code units, so drop the dangling byte — matching how the LE
  // path already tolerates odd length.
  const usable = buffer.length - (buffer.length % 2);
  const swapped = littleEndian ? buffer.subarray(0, usable) : Buffer.from(buffer.subarray(0, usable));
  if (!littleEndian) swapped.swap16();
  return swapped.toString("utf16le");
}

/** Decode Windows-1252 bytes (differs from ISO-8859-1 in 0x80..0x9F). */
export function decodeCp1252(buffer: Buffer): string {
  let result = "";
  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i];
    if (byte <= 0x7f || byte >= 0xa0) {
      result += String.fromCharCode(byte);
    } else {
      const code = CP1252_HIGH[byte - 0x80];
      result += code !== undefined ? String.fromCharCode(code) : String.fromCharCode(byte);
    }
  }
  return result;
}

export function detectEol(text: string): EolKind {
  const firstCr = text.indexOf("\r");
  if (firstCr !== -1 && text[firstCr + 1] === "\n") return "crlf";
  return "lf";
}

export function normalizeEol(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

export function applyEol(text: string, eol: EolKind): string {
  return eol === "crlf" ? text.replace(/\n/g, "\r\n") : text;
}

/**
 * Heuristic text sniff over a file's head (git-style): a BOM always means
 * text; otherwise any NUL byte means binary. High bytes stay legal — they are
 * just cp1252 characters to the ANSI fallback.
 */
export function looksLikeText(head: Uint8Array): boolean {
  if (
    startsWith(head, 0, UTF8_BOM) ||
    startsWith(head, 0, UTF16LE_BOM) ||
    startsWith(head, 0, UTF16BE_BOM)
  ) {
    return true;
  }
  return !head.includes(0);
}

/** Decode raw file bytes the way classic Notepad does (BOM, UTF-8, ANSI fallback). */
export function decodeBytes(buffer: Buffer): { text: string; encoding: EncodingKind } {
  if (startsWith(buffer, 0, UTF8_BOM)) {
    return { text: buffer.toString("utf8", 3), encoding: "utf8-bom" };
  }
  if (startsWith(buffer, 0, UTF16LE_BOM)) {
    return { text: decodeUtf16(buffer.subarray(2), true), encoding: "utf16le" };
  }
  if (startsWith(buffer, 0, UTF16BE_BOM)) {
    return { text: decodeUtf16(buffer.subarray(2), false), encoding: "utf16be" };
  }
  const utf8 = decodeStrictUtf8(buffer);
  if (utf8 !== null) {
    return { text: utf8, encoding: "utf8" };
  }
  return { text: decodeCp1252(buffer), encoding: "cp1252" };
}

export function encodeBytes(text: string, encoding: EncodingKind): Buffer {
  switch (encoding) {
    case "utf8":
      return Buffer.from(text, "utf8");
    case "utf8-bom":
      return Buffer.concat([Buffer.from(UTF8_BOM), Buffer.from(text, "utf8")]);
    case "utf16le":
      return Buffer.concat([Buffer.from(UTF16LE_BOM), Buffer.from(text, "utf16le")]);
    case "utf16be": {
      const body = Buffer.from(text, "utf16le");
      body.swap16();
      return Buffer.concat([Buffer.from(UTF16BE_BOM), body]);
    }
    case "cp1252": {
      const bytes = Buffer.alloc(text.length);
      let written = 0;
      for (const char of text) {
        const code = char.codePointAt(0) as number;
        let byte: number;
        if (code <= 0x7f || (code >= 0xa0 && code <= 0xff)) {
          byte = code;
        } else if (CP1252_REVERSE.has(code)) {
          byte = CP1252_REVERSE.get(code) as number;
        } else {
          byte = 0x3f; // "?"
        }
        bytes[written] = byte;
        written += 1;
      }
      return bytes.subarray(0, written);
    }
  }
}

export const ENCODING_LABELS: Record<EncodingKind, string> = {
  utf8: "UTF-8",
  "utf8-bom": "UTF-8 BOM",
  utf16le: "UTF-16 LE",
  utf16be: "UTF-16 BE",
  cp1252: "ANSI",
};

/** Convert a line/column offset pair into 1-based "Ln x, Col y" numbers. */
export function lineColAt(text: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  const before = text.slice(0, clamped);
  const line = (before.match(/\n/g) ?? []).length + 1;
  const lastNewline = before.lastIndexOf("\n");
  const column = clamped - lastNewline;
  return { line, column };
}

export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export type { FileEncoding };
