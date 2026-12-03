import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  DIAGRAM_ZOOM_IN,
  DIAGRAM_ZOOM_OUT,
  fitTransform,
  panBy,
  resetTransform,
  zoomAtPoint,
  zoomToPoint,
  type ViewBox,
  type ZoomTransform,
} from "../lib/diagramZoom";
import { ChevronDownIcon, CircleMinusIcon, CirclePlusIcon, XIcon } from "./icons";
import { Tooltip } from "./Tooltip";
import { useDialogA11y } from "./useDialogA11y";

export interface MermaidPreviewProps {
  /** Serialized SVG of the rendered diagram. */
  svg: string;
  title: string;
  onClose(): void;
}

const ZOOM_PRESETS = [0.5, 1, 2] as const;
const DEFAULT_VIEW_BOX: ViewBox = { x: 0, y: 0, width: 1, height: 1 };

/**
 * ZCode's mermaid preview dialog: 86vh x 90vw card with a 48px header
 * (title, zoom out, zoom dropdown, zoom in, close) and a popover canvas that
 * fits the diagram on open, zooms at the pointer (ctrl+wheel / +- keys, 0.85 /
 * 1.18 steps) and pans with a plain wheel or drag.
 */
export function MermaidPreview({
  svg,
  title,
  onClose,
}: MermaidPreviewProps): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false);
  const [canvas, setCanvas] = useState({ width: 0, height: 0 });
  const [viewBox, setViewBox] = useState<ViewBox>(DEFAULT_VIEW_BOX);
  const [transform, setTransform] = useState<ZoomTransform | null>(null);
  const [dragging, setDragging] = useState(false);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fitted = useRef(false);
  const drag = useRef<{ clientX: number; clientY: number; x: number; y: number } | null>(
    null,
  );
  const current = transform ?? { scale: 1, x: 0, y: 0 };

  useDialogA11y(dialogRef, onClose);

  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    const measure = (): void => {
      setCanvas({ width: node.clientWidth, height: node.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Measure the rendered SVG's intrinsic box for fitting/reset math.
  useEffect(() => {
    const element = surfaceRef.current?.querySelector("svg");
    if (!(element instanceof SVGSVGElement)) return;
    const box = element.viewBox?.baseVal;
    if (box && box.width > 0 && box.height > 0) {
      setViewBox({ x: box.x, y: box.y, width: box.width, height: box.height });
      return;
    }
    const rect = element.getBoundingClientRect();
    setViewBox({
      x: 0,
      y: 0,
      width: rect.width || element.clientWidth || 1,
      height: rect.height || element.clientHeight || 1,
    });
  }, [svg]);

  // Fit once the canvas and the diagram are measured (ZCode fits on open).
  useEffect(() => {
    if (fitted.current || canvas.width <= 0 || viewBox.width <= 1) return;
    fitted.current = true;
    setTransform(fitTransform(viewBox, canvas));
  }, [canvas, viewBox]);

  const center = useCallback(
    (): { x: number; y: number } => ({ x: canvas.width / 2, y: canvas.height / 2 }),
    [canvas.height, canvas.width],
  );

  const zoomBy = useCallback(
    (factor: number): void => {
      setTransform((value) => zoomAtPoint(value ?? current, factor, center()));
    },
    [center, current],
  );

  const zoomTo = useCallback(
    (scale: number): void => {
      setTransform((value) => zoomToPoint(value ?? current, scale, center()));
    },
    [center, current],
  );

  const fit = useCallback((): void => {
    setTransform(fitTransform(viewBox, canvas));
  }, [canvas, viewBox]);

  const reset = useCallback((): void => {
    setTransform(resetTransform(viewBox, canvas));
  }, [canvas, viewBox]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent): void => {
      const wrap = menuRef.current;
      if (wrap && !wrap.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomBy(DIAGRAM_ZOOM_IN);
      } else if (event.key === "-") {
        event.preventDefault();
        zoomBy(DIAGRAM_ZOOM_OUT);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomBy]);

  // ctrl+wheel zooms at the pointer; a plain wheel pans (ZCode's handler).
  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      if (event.ctrlKey) {
        const rect = node.getBoundingClientRect();
        const point = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
        setTransform((value) =>
          zoomAtPoint(value ?? current, Math.exp(-event.deltaY * 0.01), point),
        );
        return;
      }
      setTransform((value) => panBy(value ?? current, -event.deltaX, -event.deltaY));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [current]);

  const beginDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (event.button !== 0) return;
      drag.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        x: current.x,
        y: current.y,
      };
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Dragging works without pointer capture.
      }
    },
    [current.x, current.y],
  );

  const moveDrag = useCallback((event: React.PointerEvent<HTMLDivElement>): void => {
    const start = drag.current;
    if (!start) return;
    setTransform((value) => ({
      ...(value ?? current),
      x: start.x + (event.clientX - start.clientX),
      y: start.y + (event.clientY - start.clientY),
    }));
  }, [current]);

  const endDrag = useCallback((event: React.PointerEvent<HTMLDivElement>): void => {
    drag.current = null;
    setDragging(false);
    const element = event.currentTarget;
    if (element.hasPointerCapture(event.pointerId)) {
      element.releasePointerCapture(event.pointerId);
    }
  }, []);

  const pickZoom = (scale: number): void => {
    setMenuOpen(false);
    zoomTo(scale);
  };

  return createPortal(
    <div className="md-mermaid-dialog" onClick={onClose}>
      <div
        ref={dialogRef}
        className="md-mermaid-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="md-mermaid-header">
          <div className="md-mermaid-title">{title}</div>
          <div className="md-mermaid-actions">
            <Tooltip label="Zoom out" side="bottom">
              <button
                type="button"
                className="md-icon-btn"
                aria-label="Zoom out"
                onClick={() => zoomBy(DIAGRAM_ZOOM_OUT)}
              >
                <CircleMinusIcon />
              </button>
            </Tooltip>
            <div className="md-zoom-menu-wrap" ref={menuRef}>
              <Tooltip label="Zoom level" side="bottom">
                <button
                  type="button"
                  className="md-zoom-level mono"
                  aria-label="Zoom level"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  <span>{Math.round(current.scale * 100)}%</span>
                  <ChevronDownIcon size={12} />
                </button>
              </Tooltip>
              {menuOpen ? (
                <div className="md-zoom-menu" role="menu">
                  {ZOOM_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      role="menuitem"
                      className="md-zoom-menu-item"
                      onClick={() => pickZoom(preset)}
                    >
                      {`Zoom to ${Math.round(preset * 100)}%`}
                    </button>
                  ))}
                  <div className="md-zoom-menu-separator" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    className="md-zoom-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      fit();
                    }}
                  >
                    Zoom to fit
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="md-zoom-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      reset();
                    }}
                  >
                    Reset zoom
                  </button>
                </div>
              ) : null}
            </div>
            <Tooltip label="Zoom in" side="bottom">
              <button
                type="button"
                className="md-icon-btn"
                aria-label="Zoom in"
                onClick={() => zoomBy(DIAGRAM_ZOOM_IN)}
              >
                <CirclePlusIcon />
              </button>
            </Tooltip>
            <Tooltip label="Close preview" side="bottom">
              <button
                type="button"
                className="md-icon-btn"
                aria-label="Close preview"
                onClick={onClose}
              >
                <XIcon />
              </button>
            </Tooltip>
          </div>
        </div>
        <p className="md-sr-only">
          Zoomable and pannable Mermaid diagram preview.
        </p>
        <div className="md-mermaid-canvas" ref={canvasRef}>
          <div
            ref={surfaceRef}
            className="md-mermaid-surface"
            data-dragging={dragging ? "true" : undefined}
            style={{
              width: viewBox.width,
              height: viewBox.height,
              transform: `translate(${current.x}px, ${current.y}px) scale(${current.scale})`,
            }}
            onPointerDown={beginDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
