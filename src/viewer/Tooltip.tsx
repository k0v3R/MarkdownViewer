import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/**
 * ZCode-style tooltip for the viewer chrome. ZCode uses Radix tooltips with
 * `bg-tooltip` (#f0f0f0 light / #2b2b2b dark), a 1px border, rounded-lg,
 * px-3 py-1.5 and 12px text. This is the same look rendered through a portal,
 * so it escapes the code block's `overflow: hidden` (Radix portals likewise).
 * Like Radix, the bubble flips to the other side when the requested side has
 * no comfortable room inside the window, and is nudged back inside
 * horizontally after it has been measured.
 */

export interface TooltipProps {
  label: string;
  side?: "top" | "bottom";
  children: ReactNode;
}

const DELAY_MS = 300;
const GAP = 6;
const EDGE = 8;
/** Single-line bubble height (6px padding + 12px text + 2px border ≈ 31px)
    with a small allowance; known before the bubble is measured, so the side
    flip can be decided from the anchor rect alone. */
const EST_HEIGHT = 34;

interface ResolvedPosition {
  left: number;
  top: number;
  side: "top" | "bottom";
}

/**
 * Decide the bubble side the way Radix does, but against the preview pane's
 * bounds (the anchor's nearest `.md-scroll`) rather than the window: a table
 * scrolled to the top of the document keeps the bubble from covering the tab
 * strip / menu chrome above the pane. Anchors outside a pane (mermaid portal)
 * fall back to the window bounds.
 */
function resolvePosition(
  rect: DOMRect,
  requested: "top" | "bottom",
  bounds: { top: number; bottom: number },
): ResolvedPosition {
  const roomTop = rect.top - bounds.top;
  const roomBottom = bounds.bottom - rect.bottom;
  let side = requested;
  if (
    side === "top" &&
    roomTop < EST_HEIGHT + GAP + EDGE &&
    roomBottom > roomTop
  ) {
    side = "bottom";
  } else if (
    side === "bottom" &&
    roomBottom < EST_HEIGHT + GAP + EDGE &&
    roomTop > roomBottom
  ) {
    side = "top";
  }
  return {
    left: rect.left + rect.width / 2,
    top: side === "top" ? rect.top : rect.bottom,
    side,
  };
}

export function Tooltip({
  label,
  side = "top",
  children,
}: TooltipProps): ReactNode {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const bubbleRef = useRef<HTMLSpanElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  /** Last known pointer position; scrolling moves content without moving the
      pointer, so no mouseleave fires and this is what detects a stale bubble. */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [position, setPosition] = useState<ResolvedPosition | null>(null);

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setPosition(null);
  }, []);

  const update = useCallback((): void => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    // Wheel-scrolling without moving the mouse can park the pointer somewhere
    // else entirely; React never sees a mouseleave, so dismiss instead of
    // letting the bubble hang glued to its anchor (clicks elsewhere included).
    const at = pointer.current;
    if (
      at &&
      (at.x < rect.left ||
        at.x > rect.right ||
        at.y < rect.top ||
        at.y > rect.bottom)
    ) {
      hide();
      return;
    }
    const pane = anchor.closest(".md-scroll")?.getBoundingClientRect();
    const bounds = pane
      ? { top: pane.top, bottom: pane.bottom }
      : { top: 0, bottom: window.innerHeight };
    setPosition(resolvePosition(rect, side, bounds));
  }, [hide, side]);

  const show = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(update, DELAY_MS);
  }, [update]);

  useEffect(() => {
    const onMove = (event: PointerEvent): void => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const visible = position !== null;

  // Keep the bubble glued to its anchor while the page scrolls or resizes, and
  // let Escape dismiss it (Radix tooltip behaviour).
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") hide();
    };
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [hide, update, visible]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Horizontal clamp, applied once the bubble has been measured: a centered
  // bubble near the window edge (code-card buttons sit close to it) would
  // otherwise stick out. One extra pass at most — after nudging, dx is 0.
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!bubble || !position) return;
    const rect = bubble.getBoundingClientRect();
    let dx = 0;
    if (rect.left < EDGE) dx = EDGE - rect.left;
    else if (rect.right > window.innerWidth - EDGE)
      dx = window.innerWidth - EDGE - rect.right;
    let dy = 0;
    if (rect.top < EDGE) dy = EDGE - rect.top;
    else if (rect.bottom > window.innerHeight - EDGE)
      dy = window.innerHeight - EDGE - rect.bottom;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      setPosition((current) =>
        current
          ? { ...current, left: current.left + dx, top: current.top + dy }
          : current,
      );
    }
  }, [position]);

  return (
    <span
      ref={anchorRef}
      className="md-tip"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {position
        ? createPortal(
            <span
              ref={bubbleRef}
              role="tooltip"
              className={
                position.side === "bottom"
                  ? "md-tip-bubble bottom"
                  : "md-tip-bubble"
              }
              style={{ left: position.left, top: position.top }}
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
