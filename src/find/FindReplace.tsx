import { useEffect, useRef, type ReactNode } from "react";

export interface FindState {
  open: boolean;
  replace: boolean;
  query: string;
  replacement: string;
  matchCase: boolean;
  wrap: boolean;
  direction: "down" | "up";
  status: string;
}

export interface FindReplaceProps {
  state: FindState;
  showReplace: boolean;
  onPatch(patch: Partial<FindState>): void;
  onClose(): void;
  onFindNext(direction?: "down" | "up"): void;
  onReplaceCurrent(): void;
  onReplaceAll(): void;
}

/** Compact find/replace bar (classic Notepad behavior, rendered in-window). */
export function FindReplace({
  state,
  showReplace,
  onPatch,
  onClose,
  onFindNext,
  onReplaceCurrent,
  onReplaceAll,
}: FindReplaceProps): ReactNode {
  const queryRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    queryRef.current?.focus();
    queryRef.current?.select();
  }, [state.open]);

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "Enter") {
      // Shift+Enter searches upward, plain Enter searches downward.
      event.preventDefault();
      onFindNext(event.shiftKey ? "up" : "down");
    }
  };

  return (
    <div className="findbar" onKeyDown={handleKeyDown}>
      <div className="findbar-row">
        <input
          ref={queryRef}
          className="find-input"
          placeholder="Find what:"
          value={state.query}
          onChange={(event) => onPatch({ query: event.target.value })}
          aria-label="Find what"
        />
        <button type="button" className="findbar-btn" onClick={() => onFindNext()}>
          Find Next
        </button>
        {showReplace ? (
          <button type="button" className="findbar-btn" onClick={onReplaceCurrent}>
            Replace
          </button>
        ) : null}
        {showReplace ? (
          <button type="button" className="findbar-btn" onClick={onReplaceAll}>
            Replace All
          </button>
        ) : null}
        <select
          value={state.direction}
          onChange={(event) => onPatch({ direction: event.target.value as "down" | "up" })}
          aria-label="Direction"
        >
          <option value="down">Down</option>
          <option value="up">Up</option>
        </select>
        <span className="status">{state.status}</span>
        <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {showReplace ? (
        <div className="findbar-row">
          <input
            className="find-input"
            placeholder="Replace with:"
            value={state.replacement}
            onChange={(event) => onPatch({ replacement: event.target.value })}
            aria-label="Replace with"
          />
          <label>
            <input
              type="checkbox"
              checked={state.matchCase}
              onChange={(event) => onPatch({ matchCase: event.target.checked })}
            />
            Match case
          </label>
          <label>
            <input
              type="checkbox"
              checked={state.wrap}
              onChange={(event) => onPatch({ wrap: event.target.checked })}
            />
            Wrap around
          </label>
        </div>
      ) : (
        <div className="findbar-row">
          <label>
            <input
              type="checkbox"
              checked={state.matchCase}
              onChange={(event) => onPatch({ matchCase: event.target.checked })}
            />
            Match case
          </label>
          <label>
            <input
              type="checkbox"
              checked={state.wrap}
              onChange={(event) => onPatch({ wrap: event.target.checked })}
            />
            Wrap around
          </label>
        </div>
      )}
    </div>
  );
}
