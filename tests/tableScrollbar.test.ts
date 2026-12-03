import { describe, expect, it } from "vitest";
import { tableThumbGeometry } from "../src/lib/tableScrollbar";

describe("tableThumbGeometry", () => {
  it("reports no overflow within 1px and keeps the thumb full-width", () => {
    expect(
      tableThumbGeometry({ tableWidth: 700, trackWidth: 700, scrollLeft: 0 }),
    ).toEqual({ overflowing: false, thumbWidth: 700, thumbLeft: 0 });
    expect(
      tableThumbGeometry({ tableWidth: 701, trackWidth: 700, scrollLeft: 0 }),
    ).toEqual({ overflowing: false, thumbWidth: 700, thumbLeft: 0 });
  });

  it("uses the proportional thumb with no minimum width", () => {
    expect(
      tableThumbGeometry({ tableWidth: 1400, trackWidth: 700, scrollLeft: 0 })
        .thumbWidth,
    ).toBe(350);
    // Very wide tables may yield a thumb far below our old 48px clamp.
    expect(
      tableThumbGeometry({ tableWidth: 7000, trackWidth: 700, scrollLeft: 0 })
        .thumbWidth,
    ).toBe(70);
  });

  it("offsets the thumb by the table/track ratio and clamps at the end", () => {
    const half = tableThumbGeometry({
      tableWidth: 1400,
      trackWidth: 700,
      scrollLeft: 350,
    });
    expect(half).toEqual({ overflowing: true, thumbWidth: 350, thumbLeft: 175 });
    const end = tableThumbGeometry({
      tableWidth: 1400,
      trackWidth: 700,
      scrollLeft: 1000,
    });
    expect(end.thumbLeft).toBe(350);
  });

  it("hides the bar when the track has no width", () => {
    expect(
      tableThumbGeometry({ tableWidth: 900, trackWidth: 0, scrollLeft: 50 }),
    ).toEqual({ overflowing: false, thumbWidth: 0, thumbLeft: 0 });
  });
});
