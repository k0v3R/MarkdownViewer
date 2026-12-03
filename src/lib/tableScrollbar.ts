/**
 * Geometry for ZCode's markdown-table virtual scrollbar (ported from the
 * bundled `markdown-table` component). The bar is shown only when the table is
 * wider than its scroll track by more than 1px; the thumb is purely
 * proportional to table/track (no minimum width) and its offset uses the same
 * ratio, which keeps it aligned with the native scroll position.
 */

export interface TableThumbGeometry {
  overflowing: boolean;
  thumbWidth: number;
  thumbLeft: number;
}

export function tableThumbGeometry({
  tableWidth,
  trackWidth,
  scrollLeft,
}: {
  tableWidth: number;
  trackWidth: number;
  scrollLeft: number;
}): TableThumbGeometry {
  const table = Math.max(0, tableWidth);
  const track = Math.max(0, trackWidth);
  if (track <= 0 || table <= track + 1) {
    return { overflowing: false, thumbWidth: track, thumbLeft: 0 };
  }
  const thumbWidth = Math.min(track, (track * track) / table);
  const maxLeft = Math.max(0, track - thumbWidth);
  const thumbLeft = Math.min(
    maxLeft,
    Math.max(0, (track / table) * scrollLeft),
  );
  return { overflowing: true, thumbWidth, thumbLeft };
}
