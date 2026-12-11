import { describe, expect, it } from "vitest";
import {
  applyEol,
  countWords,
  decodeBytes,
  detectEol,
  encodeBytes,
  lineColAt,
  looksLikeText,
  normalizeEol,
} from "@shared/text";

describe("decodeBytes", () => {
  it("detects UTF-8 BOM and strips it", () => {
    const buffer = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("héllo", "utf8")]);
    expect(decodeBytes(buffer)).toEqual({ text: "héllo", encoding: "utf8-bom" });
  });

  it("detects UTF-16 LE with BOM", () => {
    const buffer = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("привет", "utf16le")]);
    expect(decodeBytes(buffer)).toEqual({ text: "привет", encoding: "utf16le" });
  });

  it("detects UTF-16 BE with BOM", () => {
    const body = Buffer.from("hi", "utf16le");
    body.swap16();
    const buffer = Buffer.concat([Buffer.from([0xfe, 0xff]), body]);
    expect(decodeBytes(buffer)).toEqual({ text: "hi", encoding: "utf16be" });
  });

  it("uses plain UTF-8 without BOM", () => {
    expect(decodeBytes(Buffer.from("abc", "utf8"))).toEqual({ text: "abc", encoding: "utf8" });
  });

  it("falls back to Windows-1252 for invalid UTF-8", () => {
    // 0x93 0x9c is not valid UTF-8 but is ““ in cp1252.
    const buffer = Buffer.from([0x93, 0x9c, 0x41]);
    expect(decodeBytes(buffer)).toEqual({ text: "“œA", encoding: "cp1252" });
  });
});

describe("encodeBytes", () => {
  it("roundtrips UTF-8", () => {
    const text = "данные → value";
    expect(encodeBytes(text, "utf8").toString("utf8")).toBe(text);
  });

  it("adds a BOM for utf8-bom", () => {
    const buffer = encodeBytes("x", "utf8-bom");
    expect([...buffer.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(buffer.toString("utf8", 3)).toBe("x");
  });

  it("roundtrips UTF-16 BE through a byte swap", () => {
    const text = "Тест 123";
    const decoded = decodeBytes(encodeBytes(text, "utf16be"));
    expect(decoded).toEqual({ text, encoding: "utf16be" });
  });

  it("encodes cp1252 specials (smart quotes, dash, euro)", () => {
    const buffer = encodeBytes("“—€", "cp1252");
    expect([...buffer]).toEqual([0x93, 0x97, 0x80]);
  });

  it("replaces unmappable characters with '?' for cp1252", () => {
    expect(encodeBytes("ж→?", "cp1252").toString("latin1")).toBe("???");
  });
});

describe("EOL handling", () => {
  it("detects CRLF and LF", () => {
    expect(detectEol("a\r\nb")).toBe("crlf");
    expect(detectEol("a\nb")).toBe("lf");
    expect(detectEol("a")).toBe("lf");
  });

  it("normalizes CRLF and lone CR to LF", () => {
    expect(normalizeEol("a\r\nb\rc\nd")).toBe("a\nb\nc\nd");
  });

  it("applies CRLF on save", () => {
    expect(applyEol("a\nb", "crlf")).toBe("a\r\nb");
    expect(applyEol("a\nb", "lf")).toBe("a\nb");
  });
});

describe("looksLikeText", () => {
  it("accepts ASCII, empty heads and high (cp1252) bytes", () => {
    expect(looksLikeText(Buffer.from("plain text\n", "utf8"))).toBe(true);
    expect(looksLikeText(Buffer.alloc(0))).toBe(true);
    expect(looksLikeText(Buffer.from([0x93, 0x9c, 0x41]))).toBe(true);
  });

  it("accepts BOMs", () => {
    expect(looksLikeText(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(true);
    expect(looksLikeText(Buffer.from([0xff, 0xfe]))).toBe(true);
    expect(looksLikeText(Buffer.from([0xfe, 0xff]))).toBe(true);
  });

  it("rejects NUL bytes", () => {
    // "MZ\x00\x01" - the start of a Windows PE binary.
    expect(looksLikeText(Buffer.from([0x4d, 0x5a, 0x00, 0x01]))).toBe(false);
    expect(looksLikeText(Buffer.from("text\0more", "utf8"))).toBe(false);
  });
});

describe("caret and words", () => {
  it("computes Ln/Col from offsets", () => {
    const text = "hello\nworld\n";
    expect(lineColAt(text, 0)).toEqual({ line: 1, column: 1 });
    expect(lineColAt(text, 3)).toEqual({ line: 1, column: 4 });
    expect(lineColAt(text, 6)).toEqual({ line: 2, column: 1 });
    expect(lineColAt(text, 999)).toEqual({ line: 3, column: 1 });
  });

  it("counts words", () => {
    expect(countWords("hello world foo-bar\ndon’t stop")).toBe(5);
    expect(countWords("  \n\t")).toBe(0);
  });
});
