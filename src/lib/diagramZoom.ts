/**
 * Pan/zoom transform math for the mermaid preview, mirroring ZCode's dialog:
 * transform-origin is the canvas' top-left corner (`translate(x,y) scale(s)`),
 * the initial view fits the diagram, zoom buttons multiply by 0.85 / 1.18, and
 * wheel/keyboard zoom is anchored at the pointer / canvas center.
 */

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ZoomTransform {
  scale: number;
  x: number;
  y: number;
}

export const DIAGRAM_ZOOM_MIN = 0.1;
export const DIAGRAM_ZOOM_MAX = 8;
export const DIAGRAM_ZOOM_IN = 1.18;
export const DIAGRAM_ZOOM_OUT = 0.85;

export function clampScale(scale: number): number {
  return Math.min(DIAGRAM_ZOOM_MAX, Math.max(DIAGRAM_ZOOM_MIN, scale));
}

/** Fit the diagram into the canvas with a small margin, never above 100%. */
export function fitTransform(
  viewBox: ViewBox,
  canvas: { width: number; height: number },
  margin = 16,
): ZoomTransform {
  if (
    viewBox.width <= 0 ||
    viewBox.height <= 0 ||
    canvas.width <= 0 ||
    canvas.height <= 0
  ) {
    return { scale: 1, x: 0, y: 0 };
  }
  const availableWidth = Math.max(1, canvas.width - margin * 2);
  const availableHeight = Math.max(1, canvas.height - margin * 2);
  const scale = clampScale(
    Math.min(1, availableWidth / viewBox.width, availableHeight / viewBox.height),
  );
  return centerAt(viewBox, canvas, scale);
}

/** Scale 1, centered in the canvas (ZCode's "Reset zoom"). */
export function resetTransform(
  viewBox: ViewBox,
  canvas: { width: number; height: number },
): ZoomTransform {
  return centerAt(viewBox, canvas, 1);
}

function centerAt(
  viewBox: ViewBox,
  canvas: { width: number; height: number },
  scale: number,
): ZoomTransform {
  return {
    scale,
    x: (canvas.width - viewBox.width * scale) / 2 - viewBox.x * scale,
    y: (canvas.height - viewBox.height * scale) / 2 - viewBox.y * scale,
  };
}

/** Multiply the scale, keeping the diagram point under `point` stationary. */
export function zoomAtPoint(
  transform: ZoomTransform,
  factor: number,
  point: { x: number; y: number },
): ZoomTransform {
  return zoomToPoint(transform, transform.scale * factor, point);
}

/** Set an absolute scale, keeping the diagram point under `point` stationary. */
export function zoomToPoint(
  transform: ZoomTransform,
  nextScale: number,
  point: { x: number; y: number },
): ZoomTransform {
  const scale = clampScale(nextScale);
  if (scale === transform.scale) return transform;
  const ratio = scale / transform.scale;
  return {
    scale,
    x: point.x - (point.x - transform.x) * ratio,
    y: point.y - (point.y - transform.y) * ratio,
  };
}

/** Pan by a screen-space delta. */
export function panBy(
  transform: ZoomTransform,
  dx: number,
  dy: number,
): ZoomTransform {
  return { ...transform, x: transform.x + dx, y: transform.y + dy };
}
