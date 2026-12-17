import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import type { JSX } from "react";
import type { Element } from "hast";
import {
  extractTableDataFromElement,
  tableDataToCSV,
  tableDataToMarkdown,
  type ExtraProps,
} from "streamdown";
import { CodeBlock, languageFromNode, textFromNode } from "./CodeBlock";
import { api } from "../lib/api";
import {
  anchorSlugFromHref,
  headingSlug,
  textFromHast,
  type SlugRegistry,
} from "../lib/anchors";
import { isExternalUrl, pathFromPseudoUrl } from "../lib/links";
import { isImageGalleryChildren } from "../lib/markdownBlocks";
import { hasImageExtension } from "@shared/images";
import { tableThumbGeometry } from "../lib/tableScrollbar";
import { ImageLightbox, type LightboxImage } from "./ImageLightbox";
import { MermaidBlock } from "./MermaidBlock";
import { Tooltip } from "./Tooltip";
import { showToast } from "./toast";
import {
  CopyIcon,
  DownloadIcon,
  ImageOffIcon,
  SpinnerIcon,
} from "./icons";

export interface ViewerActions {
  /** Open a local markdown file link inside this app window. */
  openLocalPath(path: string): void;
  /** Per-document slug disambiguation, set by MarkdownView for each render. */
  slugRegistry?: SlugRegistry;
}

export const ViewerContext = createContext<ViewerActions>({
  openLocalPath: () => undefined,
});

type ElementProps<K extends keyof JSX.IntrinsicElements> =
  JSX.IntrinsicElements[K] & ExtraProps;

function elementClassName(node: Element | undefined): string[] {
  const value = node?.properties?.className;
  return Array.isArray(value) ? value.map(String) : [];
}

/** Keep our ported class plus any classes streamdown/GFM attached to the node. */
function mergeClassNames(base: string, extra: unknown): string {
  const parts = [base];
  if (Array.isArray(extra)) parts.push(...extra.map(String));
  else if (typeof extra === "string" && extra.trim()) parts.push(extra);
  return parts.filter(Boolean).join(" ");
}

function isBlockCode(node: Element | undefined): boolean {
  return elementClassName(node).some((name) => /^language-/.test(name));
}

function linkTarget(href: string | undefined): string | undefined {
  return typeof href === "string" ? href : undefined;
}

/** Which horizontal scroll indicators the table needs. */
type TableScrollEdge = "none" | "left" | "right" | "both";

/* ------------------------------------------------------------------ */
/* Element overrides. Class names mirror the ported ZCode utilities;   */
/* the visual definitions live in styles/viewer.css.                   */
/* ------------------------------------------------------------------ */

export const MdHeading = (tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6") => {
  const Component: ComponentType<ElementProps<"h1">> = (props) => {
    const { node, className, ...rest } = props;
    const actions = useContext(ViewerContext);
    // Anchor targets need a slug id; streamdown itself does not generate one.
    // Duplicates get -1/-2 suffixes via the per-document registry (GitHub-style).
    const position = node?.position;
    const key = position
      ? `${position.start.line}:${position.start.column}`
      : "";
    const base = headingSlug(textFromHast(node));
    const slug = base
      ? (actions.slugRegistry?.unique(base, key) ?? base)
      : base;
    const Tag = tag;
    return (
      <Tag
        {...rest}
        className={mergeClassNames(`md-${tag}`, className)}
        id={slug ? `md-heading-${slug}` : undefined}
        data-slug={slug}
      />
    );
  };
  Component.displayName = `MdHeading${tag.toUpperCase()}`;
  return Component;
};

export const MdParagraph: ComponentType<ElementProps<"p">> = (props) => {
  const { node, children, className, ...rest } = props;
  // ZCode renders 2+ images in one paragraph as a responsive gallery instead
  // of full-size paragraph thumbnails. Whitespace-only text nodes are ignored;
  // real text keeps the paragraph intact.
  if (isImageGalleryChildren(node?.children ?? [])) {
    return (
      <div className="md-img-gallery" data-markdown-image-gallery="">
        {children}
      </div>
    );
  }
  return (
    <p className={mergeClassNames("md-p", className)} {...rest}>
      {children}
    </p>
  );
};

export const MdBlockquote: ComponentType<ElementProps<"blockquote">> = (
  props,
) => {
  const { node, className, ...rest } = props;
  void node;
  return <blockquote className={mergeClassNames("md-blockquote", className)} {...rest} />;
};

export const MdUnorderedList: ComponentType<ElementProps<"ul">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <ul className={mergeClassNames("md-ul", className)} {...rest} />;
};

export const MdOrderedList: ComponentType<ElementProps<"ol">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <ol className={mergeClassNames("md-ol", className)} {...rest} />;
};

export const MdListItem: ComponentType<ElementProps<"li">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <li className={mergeClassNames("md-li", className)} {...rest} />;
};

export const MdHorizontalRule: ComponentType<ElementProps<"hr">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <hr className={mergeClassNames("md-hr", className)} {...rest} />;
};

/** Download helper for the table toolbar. */
function downloadText(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  // Revoke after the browser has had a chance to start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Table in the ZCode markdown-table.tsx style: toolbar above the rounded
 * frame, native scrollbar hidden in favor of a hover-only virtual scrollbar
 * under the frame, inset edge shadows while overflowing. ZCode's fullscreen
 * table preview dialog is intentionally not ported (ADR-0002).
 */
export const MdTable: ComponentType<ElementProps<"table">> = (props) => {
  const { node, children, className, ...rest } = props;
  void node;
  const tableRef = useRef<HTMLTableElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const hscrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<((clientX: number) => void) | null>(null);
  const [edge, setEdge] = useState<TableScrollEdge>("none");
  const [overflowing, setOverflowing] = useState(false);
  const [sticky, setSticky] = useState(false);

  const tableData = useCallback(() => {
    const element = tableRef.current;
    return element ? extractTableDataFromElement(element) : null;
  }, []);

  const copyMarkdown = useCallback(() => {
    const data = tableData();
    if (!data) return;
    void navigator.clipboard
      .writeText(tableDataToMarkdown(data))
      .then(() => showToast("Markdown table copied"))
      .catch((error: unknown) =>
        showToast(`Failed to copy table: ${errorMessage(error)}`, "error"),
      );
  }, [tableData]);

  const saveCsv = useCallback(() => {
    try {
      const data = tableData();
      if (data) downloadText("table.csv", tableDataToCSV(data), "text/csv;charset=utf-8");
    } catch {
      showToast("Failed to download table", "error");
    }
  }, [tableData]);

  /**
   * Sync the virtual thumb, the edge shadows and the overflow-dependent
   * chrome with the scroll position. ZCode shows the bar only when
   * `tableWidth - trackWidth > 1`; the thumb is purely proportional (no
   * minimum) and its offset uses the table/track ratio.
   */
  const syncIndicator = useCallback((): void => {
    const scroll = scrollRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!scroll || !track || !thumb) return;
    const table = tableRef.current;
    // All geometry must live in layout units: the content pane carries a CSS
    // zoom, which scales getBoundingClientRect but leaves offset/client/scroll
    // metrics untouched. Mixing the two spaces corrupts the overflow gate,
    // thumb size and thumb offset whenever zoom != 100%.
    const tableWidth = table?.offsetWidth ?? scroll.scrollWidth;
    const trackWidth = track.clientWidth;
    const geometry = tableThumbGeometry({
      tableWidth,
      trackWidth,
      scrollLeft: scroll.scrollLeft,
    });
    setOverflowing(geometry.overflowing);
    thumb.style.width = `${Math.round(geometry.thumbWidth)}px`;
    thumb.style.transform = `translateX(${Math.round(geometry.thumbLeft)}px)`;

    const overflow = Math.max(0, tableWidth - trackWidth);
    const hasLeft = scroll.scrollLeft > 1;
    const hasRight = scroll.scrollLeft < overflow - 1;
    setEdge(
      !geometry.overflowing
        ? "none"
        : hasLeft && hasRight
          ? "both"
          : hasLeft
            ? "left"
            : hasRight
              ? "right"
              : "none",
    );

    // ZCode pins the virtual bar to the viewport bottom for tables taller than
    // 80% of the visible area.
    const viewer = scroll.closest(".md-scroll");
    const viewerHeight = viewer instanceof HTMLElement ? viewer.clientHeight : 0;
    const tableHeight = table?.offsetHeight ?? 0;
    setSticky(viewerHeight > 0 && tableHeight > viewerHeight * 0.8);
  }, []);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    syncIndicator();
    scroll.addEventListener("scroll", syncIndicator, { passive: true });
    const observer = new ResizeObserver(syncIndicator);
    observer.observe(scroll);
    if (tableRef.current) observer.observe(tableRef.current);
    return () => {
      scroll.removeEventListener("scroll", syncIndicator);
      observer.disconnect();
    };
  }, [syncIndicator]);

  // The wheel listener must be non-passive to keep the page from scrolling.
  useEffect(() => {
    const host = hscrollRef.current;
    if (!host) return;
    const onWheel = (event: WheelEvent): void => {
      const scroll = scrollRef.current;
      if (!scroll) return;
      event.preventDefault();
      scroll.scrollLeft += event.deltaY + event.deltaX;
    };
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => host.removeEventListener("wheel", onWheel);
  }, []);

  const beginDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>, jump: boolean): void => {
      const track = trackRef.current;
      const scroll = scrollRef.current;
      const thumb = thumbRef.current;
      if (!track || !scroll || !thumb || event.button !== 0) return;
      // The drag math runs in layout units (clientWidth/offsetWidth), but
      // pointer coordinates are viewport units. The content pane's CSS zoom
      // makes them differ; the track's own rect/client ratio converts.
      const trackRect = track.getBoundingClientRect();
      const zoom = track.clientWidth > 0 ? trackRect.width / track.clientWidth : 1;
      const trackWidth = track.clientWidth;
      const thumbWidth = thumb.offsetWidth;
      const maxThumb = Math.max(0, trackWidth - thumbWidth);
      if (maxThumb <= 0) return;
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a nicety; drag tracking works without it.
      }
      const tableWidth = tableRef.current?.offsetWidth ?? scroll.scrollWidth;
      const ratio = tableWidth / trackWidth;
      // Grabbing the thumb keeps the grabbed point under the cursor; clicking
      // the track centers the thumb under it.
      const grabbed = jump
        ? thumbWidth / 2
        : Math.min(
            thumbWidth,
            Math.max(0, (event.clientX - thumb.getBoundingClientRect().left) / zoom),
          );
      dragRef.current = (clientX: number): void => {
        const thumbLeft = Math.min(
          maxThumb,
          Math.max(0, (clientX - trackRect.left) / zoom - grabbed),
        );
        scroll.scrollLeft = thumbLeft * ratio;
      };
      if (jump) dragRef.current(event.clientX);
    },
    [],
  );

  const onDragMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      dragRef.current?.(event.clientX);
    },
    [],
  );

  const endDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      dragRef.current = null;
      const element = event.currentTarget;
      if (element.hasPointerCapture(event.pointerId))
        element.releasePointerCapture(event.pointerId);
    },
    [],
  );

  return (
    <div className="md-table-root">
      <div className="md-table-toolbar" data-markdown-table-toolbar="">
        <Tooltip label="Download CSV">
          <button
            type="button"
            className="md-icon-btn"
            aria-label="Download CSV"
            onClick={saveCsv}
          >
            <DownloadIcon />
          </button>
        </Tooltip>
        <Tooltip label="Copy Markdown">
          <button
            type="button"
            className="md-icon-btn"
            aria-label="Copy Markdown"
            onClick={copyMarkdown}
          >
            <CopyIcon />
          </button>
        </Tooltip>
      </div>
      <div className="md-table-frame">
        <div className="md-table-border">
          <div className="md-table-scroll" ref={scrollRef}>
            <div className="md-table-width">
              <table
                ref={tableRef}
                {...rest}
                className={mergeClassNames("md-table", className)}
              >
                {children}
              </table>
            </div>
          </div>
          {edge === "left" || edge === "both" ? (
            <div className="md-table-edge-shadow left" aria-hidden="true" />
          ) : null}
          {edge === "right" || edge === "both" ? (
            <div className="md-table-edge-shadow right" aria-hidden="true" />
          ) : null}
        </div>
        <div
          className={
            "md-table-hscroll" +
            (overflowing ? " overflowing" : "") +
            (sticky ? " sticky" : "")
          }
          aria-hidden={!overflowing}
          data-markdown-table-virtual-scroll-visible={
            overflowing ? "true" : "false"
          }
          ref={hscrollRef}
          onPointerDown={(event) => {
            // Clicks on the thumb are handled by the thumb itself; a click on
            // the track jumps the thumb under the cursor.
            if (event.target === event.currentTarget) beginDrag(event, true);
          }}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="md-table-hscroll-track" ref={trackRef}>
            <div
              className="md-table-hscroll-thumb"
              ref={thumbRef}
              onPointerDown={(event) => {
                event.stopPropagation();
                beginDrag(event, false);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const MdTableHeader: ComponentType<ElementProps<"thead">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <thead className={mergeClassNames("", className)} {...rest} />;
};

export const MdTableBody: ComponentType<ElementProps<"tbody">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <tbody className={mergeClassNames("", className)} {...rest} />;
};

export const MdTableRow: ComponentType<ElementProps<"tr">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <tr className={mergeClassNames("md-tr", className)} {...rest} />;
};

export const MdTableHead: ComponentType<ElementProps<"th">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <th className={mergeClassNames("md-th", className)} {...rest} />;
};

export const MdTableCell: ComponentType<ElementProps<"td">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  return <td className={mergeClassNames("md-td", className)} {...rest} />;
};

/**
 * Ported from ZCode markdown-image.tsx: loading shimmer, bordered error
 * placeholder, click-to-open the pan/zoom lightbox (cursor-zoom-in on the
 * thumbnail). Opening collects the document's images for prev/next navigation.
 */
export const MdImage: ComponentType<ElementProps<"img">> = (props) => {
  const { node, className, ...rest } = props;
  void node;
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [state, setState] = useState<{
    src: string;
    status: "loading" | "ok" | "error";
  }>({ src: "", status: "loading" });
  const [gallery, setGallery] = useState<{
    images: LightboxImage[];
    index: number;
  } | null>(null);
  const src = typeof rest.src === "string" ? rest.src : undefined;
  const alt = typeof rest.alt === "string" && rest.alt ? rest.alt : "image";
  // Keyed by src: a cached image can fire onLoad before effects run, so a
  // `setStatus("loading")` effect would leave it shimmering forever.
  const status = src && state.src === src ? state.status : "loading";

  const report = useCallback(
    (next: "ok" | "error"): void => {
      if (src) setState({ src, status: next });
    },
    [src],
  );

  const open = useCallback((): void => {
    if (status !== "ok" || !src) return;
    const button = buttonRef.current;
    const current = button?.querySelector<HTMLImageElement>("img");
    // ZCode navigates prev/next inside the image's gallery only; a standalone
    // image opens on its own.
    const galleryRoot = button?.closest("[data-markdown-image-gallery]") ?? null;
    const nodes = galleryRoot
      ? Array.from(galleryRoot.querySelectorAll<HTMLImageElement>("img.md-img"))
      : current
        ? [current]
        : [];
    const images: LightboxImage[] = nodes.map((element) => ({
      src: element.currentSrc || element.src,
      alt: element.alt || "image",
    }));
    const index = current ? Math.max(0, nodes.indexOf(current)) : 0;
    setGallery({
      images: images.length > 0 ? images : [{ src, alt }],
      index,
    });
  }, [alt, src, status]);

  if (!src || status === "error") {
    return (
      <span
        className="md-img-error"
        data-markdown-image-state="error"
        role="img"
        aria-label="This image preview is currently unavailable."
        title={typeof rest.title === "string" ? rest.title : undefined}
      >
        <ImageOffIcon size={24} />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className="md-img-button"
        data-markdown-image=""
        data-streamdown="image"
        onClick={open}
        aria-label="Open image preview"
      >
        <img
          {...rest}
          className={mergeClassNames(
            status === "loading" ? "md-img loading" : "md-img",
            className,
          )}
          data-markdown-image-state={status}
          loading="lazy"
          draggable={false}
          alt={alt}
          src={src}
          onLoad={() => report("ok")}
          onError={() => report("error")}
        />
        {status === "loading" ? (
          <span
            className="md-img-loading"
            data-markdown-image-state="loading"
            role="status"
            aria-label="Loading..."
          >
            <SpinnerIcon size={24} />
          </span>
        ) : null}
      </button>
      {gallery ? (
        <ImageLightbox
          images={gallery.images}
          startIndex={gallery.index}
          onClose={() => setGallery(null)}
        />
      ) : null}
    </>
  );
};

export const MdInlineCode: ComponentType<ElementProps<"code">> = (props) => {
  const { node, children, className, ...rest } = props;
  if (isBlockCode(node)) {
    return (
      <code className={allClassNames(className)} {...rest}>
        {children}
      </code>
    );
  }
  return (
    <code className={mergeClassNames("md-inline-code", className)} {...rest}>
      {children}
    </code>
  );
};

/** Preserve streamdown/GFM classes without adding one of ours. */
function allClassNames(className: unknown): string {
  return mergeClassNames("", className);
}

export const MdPre: ComponentType<ElementProps<"pre">> = (props) => {
  const { node, children } = props;
  const language = languageFromNode(node).toLowerCase();
  // Mermaid fences render inside ZCode's code-block shell (no language chip,
  // preview + copy actions). Math is replaced by rehype-katex before React
  // renders, so it never reaches this dispatcher.
  if (language === "mermaid") {
    const code = textFromNode(node).replace(/\n$/, "");
    return <MermaidBlock code={code} />;
  }
  return <CodeBlock node={node}>{children}</CodeBlock>;
};

function decodeFragment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export const MdLink: ComponentType<ElementProps<"a">> = (props) => {
  const { node, children, href, className, ...rest } = props;
  const { openLocalPath } = useContext(ViewerContext);
  const target = linkTarget(href);
  const [preview, setPreview] = useState<{ src: string; alt: string } | null>(
    null,
  );

  const onClick = (event: React.MouseEvent<HTMLAnchorElement>): void => {
    if (!target) return;
    event.preventDefault();
    if (target.startsWith("#")) {
      // Scope to the current document pane: background tabs are also mounted.
      const pane = event.currentTarget.closest(".doc-pane") as HTMLElement | null;
      const scope: ParentNode = pane ?? document;
      const wanted = anchorSlugFromHref(target);
      const heading = wanted
        ? scope.querySelector(`[data-slug="${CSS.escape(wanted)}"]`)
        : null;
      // Raw HTML anchors (`<a id="x">`, footnote sections) are not headings;
      // fall back to the element id, with and without the sanitizer prefix.
      const raw = decodeFragment(target.slice(1));
      const direct =
        scope.querySelector(`[id="${CSS.escape(raw)}"]`) ??
        scope.querySelector(
          `[id="${CSS.escape(raw.replace(/^user-content-/, ""))}"]`,
        ) ??
        scope.querySelector(
          `[id="user-content-${CSS.escape(raw.replace(/^user-content-/, ""))}"]`,
        );
      const destination = heading ?? direct;
      if (destination) destination.scrollIntoView({ block: "start" });
      return;
    }
    const localPath = pathFromPseudoUrl(target);
    if (localPath) {
      if (hasImageExtension(localPath)) {
        setPreview({ src: target, alt: textFromHast(node) || decodeFragment(target) });
        return;
      }
      openLocalPath(localPath);
      return;
    }
    if (isExternalUrl(target)) {
      if (api) void api.openExternal(target).catch(() => undefined);
      else window.open(target, "_blank", "noopener,noreferrer");
    }
  };

  if (!target) {
    return <span className={mergeClassNames("md-link", className)}>{children}</span>;
  }

  const external = isExternalUrl(target);
  return (
    <>
      <a
        {...rest}
        href={target}
        className={mergeClassNames("md-link", className)}
        onClick={onClick}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer noopener" : undefined}
      >
        {children}
      </a>
      {preview ? (
        <ImageLightbox
          images={[preview]}
          startIndex={0}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </>
  );
};

export const mdComponents = {
  h1: MdHeading("h1"),
  h2: MdHeading("h2"),
  h3: MdHeading("h3"),
  h4: MdHeading("h4"),
  h5: MdHeading("h5"),
  h6: MdHeading("h6"),
  p: MdParagraph,
  blockquote: MdBlockquote,
  ul: MdUnorderedList,
  ol: MdOrderedList,
  li: MdListItem,
  hr: MdHorizontalRule,
  table: MdTable,
  thead: MdTableHeader,
  tbody: MdTableBody,
  tr: MdTableRow,
  th: MdTableHead,
  td: MdTableCell,
  img: MdImage,
  code: MdInlineCode,
  pre: MdPre,
  a: MdLink,
} as const;
