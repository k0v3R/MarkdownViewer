import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { tabStripEdges, type TabStripEdges } from "../lib/tabStrip";
import { Tooltip } from "../viewer/Tooltip";

/** Private dataTransfer type for tab reordering (never a drop target elsewhere). */
export const TAB_DRAG_TYPE = "application/x-markdown-viewer-tab";

export interface TabItem {
  id: string;
  name: string;
  dirty: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeId: string;
  onSelect(id: string): void;
  onClose(id: string): void;
  /** Move a tab so it sits at the position of `toId`. */
  onReorder(fromId: string, toId: string): void;
  /** Open a fresh empty document tab. */
  onNewTab(): void;
}

/** How far one chevron click pans, as a share of the visible strip width. */
const SCROLL_STEP = 0.75;

/** Document tab strip below the title bar (multi-document support, draggable).
 * Tabs scroll inside `.tabs-scroll` when they overflow the window; chevron
 * buttons pinned at the strip edges drive the pan (the native bar is hidden). */
export function Tabs({ tabs, activeId, onSelect, onClose, onReorder, onNewTab }: TabsProps): ReactNode {
  const dragId = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeTabRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState<TabStripEdges>({
    overflowing: false,
    canLeft: false,
    canRight: false,
  });

  const sync = useCallback((): void => {
    const el = scrollRef.current;
    if (!el) return;
    setEdges((prev) => {
      const next = tabStripEdges({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollLeft: el.scrollLeft,
      });
      // Scroll events fire at high frequency; skip re-renders while idle.
      return prev.overflowing === next.overflowing &&
        prev.canLeft === next.canLeft &&
        prev.canRight === next.canRight
        ? prev
        : next;
    });
  }, []);

  const assignActiveTab = useCallback((node: HTMLDivElement | null): void => {
    activeTabRef.current = node;
  }, []);

  const scrollTabs = (direction: 1 | -1): void => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft += direction * el.clientWidth * SCROLL_STEP;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    sync();
    const onWheel = (event: WheelEvent): void => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      const max = el.scrollWidth - el.clientWidth;
      // Take the wheel only while the strip can follow it; at an edge the
      // event passes through to whatever is behind the strip.
      if ((delta < 0 && el.scrollLeft <= 0) || (delta > 0 && el.scrollLeft >= max)) return;
      event.preventDefault();
      el.scrollLeft = Math.min(max, Math.max(0, el.scrollLeft + delta));
    };
    el.addEventListener("scroll", sync, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      el.removeEventListener("wheel", onWheel);
      observer.disconnect();
    };
  }, [sync]);

  // Tab list changes (open, close, rename, dirty) resize the content without
  // resizing the scroller, so re-sync when the list actually changes. The
  // `tabs` prop is a fresh array on every parent render (docs patch on every
  // keystroke), so gate both effects on a content signature — otherwise every
  // input event would force a layout read for a no-op sync.
  const tabsKey = tabs
    .map((tab) => `${tab.id}\u0000${tab.name}\u0000${tab.dirty ? "1" : "0"}`)
    .join("\u0001");
  useEffect(() => {
    sync();
  }, [tabsKey, sync]);

  // Keep the active tab on screen: selecting, closing, reordering or opening
  // can leave it fully or partly outside the scroll viewport.
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId, tabsKey]);

  return (
    <div className="tabs-bar">
      {edges.overflowing ? (
        <Tooltip label="Scroll tabs left">
          <button
            type="button"
            className="tabs-scroll-btn"
            aria-label="Scroll tabs left"
            disabled={!edges.canLeft}
            onClick={() => scrollTabs(-1)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </Tooltip>
      ) : null}
      <div className="tabs-scroll" role="tablist" ref={scrollRef}>
        {tabs.map((tab) => (
          <Tooltip key={tab.id} label={tab.name}>
            <div
              ref={tab.id === activeId ? assignActiveTab : undefined}
              className={tab.id === activeId ? "tab active" : "tab"}
              onClick={() => onSelect(tab.id)}
              onAuxClick={(event) => {
                if (event.button === 1) onClose(tab.id);
              }}
              draggable
              onDragStart={(event) => {
                dragId.current = tab.id;
                event.dataTransfer.effectAllowed = "move";
                // Private type: a text/plain payload would be inserted as literal
                // text by any textarea the tab is dropped on.
                event.dataTransfer.setData(TAB_DRAG_TYPE, tab.id);
              }}
              onDragOver={(event) => {
                if (dragId.current !== null && dragId.current !== tab.id) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const from = dragId.current;
                dragId.current = null;
                if (from !== null && from !== tab.id) onReorder(from, tab.id);
              }}
              onDragEnd={() => {
                dragId.current = null;
              }}
              role="tab"
              aria-selected={tab.id === activeId}
            >
              <span className="tab-name">
                {tab.dirty ? <span className="tab-dirty-dot" /> : null}
                {tab.name}
              </span>
              <button
                type="button"
                className="tab-close"
                aria-label={`Close ${tab.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onClose(tab.id);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </svg>
              </button>
            </div>
          </Tooltip>
        ))}
      </div>
      {edges.overflowing ? (
        <Tooltip label="Scroll tabs right">
          <button
            type="button"
            className="tabs-scroll-btn"
            aria-label="Scroll tabs right"
            disabled={!edges.canRight}
            onClick={() => scrollTabs(1)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </Tooltip>
      ) : null}
      <Tooltip label="New tab">
        <button
          type="button"
          className="tab-new"
          aria-label="New tab"
          onClick={onNewTab}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
        </button>
      </Tooltip>
      <div className="tabs-rest" />
    </div>
  );
}
