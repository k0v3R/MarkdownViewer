import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Right-click menu drawn in the renderer with the same chrome as the
 * File/Edit/View dropdowns (`.menu-dropdown` rounding and padding, `.menu-item`
 * rows) — the native `Menu.popup()` popup cannot be styled to match.
 */

export interface ContextMenuItem {
  kind: "item";
  label: string;
  accelerator?: string;
  disabled?: boolean;
  run(): void;
}

export interface ContextMenuSeparator {
  kind: "separator";
}

export type ContextMenuEntry = ContextMenuItem | ContextMenuSeparator;

export function separator(): ContextMenuSeparator {
  return { kind: "separator" };
}

export interface ContextMenuState {
  /** Pointer position (viewport coordinates) the menu opens at. */
  x: number;
  y: number;
  entries: ContextMenuEntry[];
}

const EDGE = 8;

export function ContextMenu({
  menu,
  onClose,
}: {
  menu: ContextMenuState;
  onClose(): void;
}): ReactNode {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Clamp against the measured size after the first paint, then keep the menu
  // closed on Escape / scroll / resize — a fixed menu must never detach from
  // the point it was opened at.
  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const left = Math.max(
      EDGE,
      Math.min(menu.x, window.innerWidth - rect.width - EDGE),
    );
    const top = Math.max(
      EDGE,
      Math.min(menu.y, window.innerHeight - rect.height - EDGE),
    );
    setPos((current) =>
      current &&
      Math.abs(current.left - left) <= 0.5 &&
      Math.abs(current.top - top) <= 0.5
        ? current
        : { left, top },
    );
  }, [menu.x, menu.y]);

  useLayoutEffect(() => {
    if (!pos) return;
    // Focus stays wherever the right-click put it (the editor needs it for
    // execCommand actions); Escape / scroll / resize all close the menu.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    const onScroll = (): void => onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [onClose, pos]);

  return createPortal(
    <div
      className="ctx-backdrop"
      onMouseDown={(event) => {
        event.preventDefault();
        onClose();
      }}
      onContextMenu={(event) => {
        // Reopening elsewhere is the document handler's job; here the backdrop
        // must only make sure the native default stays suppressed.
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        className="menu-dropdown ctx-menu"
        role="menu"
        tabIndex={-1}
        style={{
          left: pos?.left ?? menu.x,
          top: pos?.top ?? menu.y,
          visibility: pos ? "visible" : "hidden",
        }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {menu.entries.map((entry, index) =>
          entry.kind === "separator" ? (
            <div className="menu-separator" key={index} />
          ) : (
            <button
              type="button"
              key={index}
              className="menu-item"
              role="menuitem"
              disabled={entry.disabled}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onClose();
                entry.run();
              }}
            >
              <span className="menu-mark" />
              <span className="menu-label">{entry.label}</span>
              {entry.accelerator ? (
                <span className="menu-accel">{entry.accelerator}</span>
              ) : null}
            </button>
          ),
        )}
      </div>
    </div>,
    document.body,
  );
}
