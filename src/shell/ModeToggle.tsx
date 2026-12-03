import type { ReactNode } from "react";
import type { ViewMode } from "@shared/types";
import { Tooltip } from "../viewer/Tooltip";

export interface ModeToggleProps {
  mode: ViewMode;
  fileName: string;
  dirty: boolean;
  onToggle(): void;
}

/** Thin strip under the menu: file name + segmented Preview/Edit control. */
export function ModeToggle({ mode, fileName, dirty, onToggle }: ModeToggleProps): ReactNode {
  return (
    <div className="mode-strip">
      <span className="file-name">
        {dirty ? "*" : ""}
        {fileName}
      </span>
      <div className="mode-toggle" role="tablist" aria-label="View mode">
        <Tooltip label="Rendered preview">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "view"}
            className={mode === "view" ? "active" : ""}
            onClick={() => mode !== "view" && onToggle()}
          >
            <EyeIcon />
            Preview
          </button>
        </Tooltip>
        <Tooltip label="Plain text editing">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "edit"}
            className={mode === "edit" ? "active" : ""}
            onClick={() => mode !== "edit" && onToggle()}
          >
            <CodeIcon />
            Edit
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

function EyeIcon(): ReactNode {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function CodeIcon(): ReactNode {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m16 18 6-6-6-6" />
      <path d="m8 6-6 6 6 6" />
    </svg>
  );
}
