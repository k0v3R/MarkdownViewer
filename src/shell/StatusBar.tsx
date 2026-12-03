import type { ReactNode } from "react";
import type { EncodingKind, EolKind, ViewMode } from "@shared/types";

const ENCODING_LABELS: Record<EncodingKind, string> = {
  utf8: "UTF-8",
  "utf8-bom": "UTF-8 BOM",
  utf16le: "UTF-16 LE",
  utf16be: "UTF-16 BE",
  cp1252: "ANSI",
};

export interface StatusBarProps {
  visible: boolean;
  mode: ViewMode;
  caret: { line: number; column: number } | null;
  stats: { words: number; chars: number } | null;
  zoomPercent: number;
  encoding: EncodingKind;
  eol: EolKind;
  browserPreview: boolean;
}

export function StatusBar({
  visible,
  mode,
  caret,
  stats,
  zoomPercent,
  encoding,
  eol,
  browserPreview,
}: StatusBarProps): ReactNode {
  if (!visible) return null;
  return (
    <div className="statusbar">
      {browserPreview ? <span className="cell">Browser preview</span> : null}
      {mode === "edit" && caret ? (
        <span className="cell">
          Ln {caret.line}, Col {caret.column}
        </span>
      ) : null}
      {mode === "view" && stats ? (
        <span className="cell">
          {stats.words} words · {stats.chars} chars
        </span>
      ) : null}
      <span className="spacer" />
      <span className="cell zoom-cell">{zoomPercent}%</span>
      <span className="cell">{eol.toUpperCase()}</span>
      <span className="cell">{ENCODING_LABELS[encoding]}</span>
    </div>
  );
}
