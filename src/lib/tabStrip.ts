/**
 * Edge state for the document tab strip's chevron scrolling. Tabs are clipped
 * by the strip's scroll viewport and panned with chevron buttons; overflow and
 * both scroll directions use the same 1px tolerance as the virtual table
 * scrollbar so sub-pixel rounding never flickers a chevron on or off.
 */

export interface TabStripEdges {
  overflowing: boolean;
  canLeft: boolean;
  canRight: boolean;
}

export function tabStripEdges({
  scrollWidth,
  clientWidth,
  scrollLeft,
}: {
  scrollWidth: number;
  clientWidth: number;
  scrollLeft: number;
}): TabStripEdges {
  const max = scrollWidth - clientWidth;
  if (clientWidth <= 0 || max <= 1) {
    return { overflowing: false, canLeft: false, canRight: false };
  }
  return {
    overflowing: true,
    canLeft: scrollLeft > 1,
    canRight: scrollLeft < max - 1,
  };
}
