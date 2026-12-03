import { useCallback, useRef, useState, type PointerEvent } from "react";

/**
 * Small pan/zoom model shared by the image lightbox and the mermaid preview.
 * Mirrors ZCode's image viewer: 50%..300% in 0.5 steps, drag-to-pan while the
 * content is scaled, offsets clamped by the caller (which knows the viewport
 * and content sizes).
 */

export const PAN_ZOOM_MIN = 0.5;
export const PAN_ZOOM_MAX = 3;
export const PAN_ZOOM_STEP = 0.5;

interface View {
  scale: number;
  x: number;
  y: number;
}

interface DragStart {
  clientX: number;
  clientY: number;
  originX: number;
  originY: number;
}

export type OffsetClamp = (
  offset: { x: number; y: number },
  scale: number,
) => { x: number; y: number };

export interface PanZoom {
  scale: number;
  x: number;
  y: number;
  dragging: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(scale: number): void;
  reset(): void;
  beginDrag(event: PointerEvent): void;
  moveDrag(event: PointerEvent, clamp?: OffsetClamp): void;
  endDrag(event: PointerEvent): void;
}

const clampScale = (scale: number): number =>
  Math.min(PAN_ZOOM_MAX, Math.max(PAN_ZOOM_MIN, scale));

export function usePanZoom(clamp?: OffsetClamp): PanZoom {
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<DragStart | null>(null);

  const rescaled = useCallback(
    (current: View, scale: number): View => {
      const ratio = scale / current.scale;
      const raw = { x: current.x * ratio, y: current.y * ratio };
      return { scale, ...(clamp ? clamp(raw, scale) : raw) };
    },
    [clamp],
  );

  const zoomTo = useCallback(
    (next: number): void => {
      setView((current) => {
        const scale = clampScale(next);
        if (scale === current.scale) return current;
        return rescaled(current, scale);
      });
    },
    [rescaled],
  );

  const zoomIn = useCallback((): void => {
    setView((current) => {
      const scale = clampScale(current.scale + PAN_ZOOM_STEP);
      return rescaled(current, scale);
    });
  }, [rescaled]);

  const zoomOut = useCallback((): void => {
    setView((current) => {
      const scale = clampScale(current.scale - PAN_ZOOM_STEP);
      return rescaled(current, scale);
    });
  }, [rescaled]);

  const reset = useCallback((): void => {
    setView({ scale: 1, x: 0, y: 0 });
  }, []);

  const beginDrag = useCallback(
    (event: PointerEvent): void => {
      if (event.button !== 0) return;
      drag.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        originX: view.x,
        originY: view.y,
      };
      setDragging(true);
      try {
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a nicety; dragging works without it.
      }
    },
    [view.x, view.y],
  );

  const moveDrag = useCallback(
    (event: PointerEvent, clamp?: OffsetClamp): void => {
      const start = drag.current;
      if (!start) return;
      const next = {
        x: start.originX + (event.clientX - start.clientX),
        y: start.originY + (event.clientY - start.clientY),
      };
      setView((current) => {
        const offset = clamp ? clamp(next, current.scale) : next;
        return { ...current, ...offset };
      });
    },
    [],
  );

  const endDrag = useCallback((event: PointerEvent): void => {
    drag.current = null;
    setDragging(false);
    const element = event.currentTarget as HTMLElement;
    if (element.hasPointerCapture?.(event.pointerId)) {
      element.releasePointerCapture(event.pointerId);
    }
  }, []);

  return {
    scale: view.scale,
    x: view.x,
    y: view.y,
    dragging,
    canZoomIn: view.scale < PAN_ZOOM_MAX,
    canZoomOut: view.scale > PAN_ZOOM_MIN,
    zoomIn,
    zoomOut,
    zoomTo,
    reset,
    beginDrag,
    moveDrag,
    endDrag,
  };
}
