import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePanZoom, type OffsetClamp } from "../lib/panZoom";
import { imageDownloadName } from "../lib/download";
import { api } from "../lib/api";
import { showToast } from "./toast";
import { useDialogA11y } from "./useDialogA11y";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  DownloadIcon,
  MinusIcon,
  PlusIcon,
  XIcon,
} from "./icons";

export interface LightboxImage {
  src: string;
  alt: string;
}

export interface ImageLightboxProps {
  images: LightboxImage[];
  startIndex: number;
  onClose(): void;
}

const clampNumber = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/**
 * ZCode's markdown-image preview: translucent app-background overlay with a
 * blur, a pan/zoom surface, zoom controls (50..300%, reset), download,
 * prev/next through the document's images, and close/Esc.
 */
export function ImageLightbox({
  images,
  startIndex,
  onClose,
}: ImageLightboxProps): ReactNode {
  const [index, setIndex] = useState(startIndex);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const image = images[index] ?? images[0];
  const total = images.length;

  useDialogA11y(dialogRef, onClose);

  const base = useMemo(() => {
    if (!natural || viewport.width <= 0 || viewport.height <= 0) {
      return { width: 0, height: 0 };
    }
    const ratio = Math.min(
      1,
      viewport.width / natural.width,
      viewport.height / natural.height,
    );
    return { width: natural.width * ratio, height: natural.height * ratio };
  }, [natural, viewport]);

  const clampOffset: OffsetClamp = useCallback(
    (offset, scale) => {
      const maxX = Math.max(0, (base.width * scale - viewport.width) / 2);
      const maxY = Math.max(0, (base.height * scale - viewport.height) / 2);
      return {
        x: clampNumber(offset.x, -maxX, maxX),
        y: clampNumber(offset.y, -maxY, maxY),
      };
    },
    [base.height, base.width, viewport.height, viewport.width],
  );

  const pan = usePanZoom(clampOffset);
  const reset = pan.reset;
  useEffect(() => {
    setNatural(null);
    reset();
  }, [image?.src, reset]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const measure = (): void => {
      setViewport({ width: node.clientWidth, height: node.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const go = useCallback(
    (delta: number): void => {
      if (total < 2) return;
      setIndex((current) => (current + delta + total) % total);
    },
    [total],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        go(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, onClose]);

  // Ctrl+wheel zooms the image while the modal is open. Without this the
  // gesture falls through to the document pane's window-level wheel handler
  // and rescales the hidden pane behind the overlay (and persists it).
  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (event.deltaY < 0) pan.zoomIn();
      else if (event.deltaY > 0) pan.zoomOut();
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [pan.zoomIn, pan.zoomOut]);

  const download = useCallback((): void => {
    if (!image) return;
    const name = imageDownloadName(image.alt, image.src, index);
    if (api) {
      void api
        .saveImage(image.src, name)
        .then((result) => {
          if (result.ok) showToast("Download complete");
          else if (!result.canceled) showToast("Failed to download image", "error");
        })
        .catch(() => showToast("Failed to download image", "error"));
      return;
    }
    // Browser preview: same-origin fixtures still support the download attribute.
    const anchor = document.createElement("a");
    anchor.href = image.src;
    anchor.download = name;
    anchor.click();
    showToast("Image download started");
  }, [image, index]);

  if (!image) return null;

  return createPortal(
    <div
      className="md-image-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      ref={dialogRef}
      tabIndex={-1}
      onClick={onClose}
    >
      <div
        className="md-image-viewer-viewport"
        ref={viewportRef}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          className="md-image-viewer-surface"
          data-dragging={pan.dragging ? "true" : undefined}
          style={{
            width: base.width || undefined,
            height: base.height || undefined,
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${pan.scale})`,
          }}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={pan.beginDrag}
          onPointerMove={(event) => pan.moveDrag(event, clampOffset)}
          onPointerUp={pan.endDrag}
          onPointerCancel={pan.endDrag}
          onLostPointerCapture={pan.endDrag}
        >
          <img
            src={image.src}
            alt={image.alt}
            draggable={false}
            className="md-image-viewer-img"
            onLoad={(event) => {
              const element = event.currentTarget;
              setNatural({
                width: element.naturalWidth || element.width,
                height: element.naturalHeight || element.height,
              });
            }}
          />
        </div>
      </div>

      <div
        className="md-image-viewer-actions"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="md-icon-btn sm round"
          aria-label="Zoom out"
          disabled={!pan.canZoomOut}
          onClick={pan.zoomOut}
        >
          <MinusIcon />
        </button>
        <button
          type="button"
          className="md-zoom-level"
          title="Reset zoom"
          onClick={pan.reset}
        >
          {Math.round(pan.scale * 100)}%
        </button>
        <button
          type="button"
          className="md-icon-btn sm round"
          aria-label="Zoom in"
          disabled={!pan.canZoomIn}
          onClick={pan.zoomIn}
        >
          <PlusIcon />
        </button>
        <span className="md-image-viewer-divider" aria-hidden="true" />
        <button
          type="button"
          className="md-icon-btn sm round"
          aria-label="Download image"
          onClick={download}
        >
          <DownloadIcon />
        </button>
      </div>

      <div
        className="md-image-viewer-close"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="md-icon-btn bordered"
          aria-label="Close image preview"
          onClick={onClose}
        >
          <XIcon />
        </button>
      </div>

      {total > 1 ? (
        <>
          <button
            type="button"
            className="md-image-viewer-nav prev"
            aria-label="Previous image"
            onClick={(event) => {
              event.stopPropagation();
              go(-1);
            }}
          >
            <ArrowLeftIcon />
          </button>
          <button
            type="button"
            className="md-image-viewer-nav next"
            aria-label="Next image"
            onClick={(event) => {
              event.stopPropagation();
              go(1);
            }}
          >
            <ArrowRightIcon />
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  );
}
