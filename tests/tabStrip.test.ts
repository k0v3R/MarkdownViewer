import { describe, expect, it } from "vitest";
import { tabStripEdges } from "../src/lib/tabStrip";

describe("tabStripEdges", () => {
  it("reports no overflow within 1px and hides the chevrons", () => {
    expect(
      tabStripEdges({ scrollWidth: 700, clientWidth: 700, scrollLeft: 0 }),
    ).toEqual({ overflowing: false, canLeft: false, canRight: false });
    expect(
      tabStripEdges({ scrollWidth: 701, clientWidth: 700, scrollLeft: 0 }),
    ).toEqual({ overflowing: false, canLeft: false, canRight: false });
  });

  it("disables the left chevron at the left edge", () => {
    expect(
      tabStripEdges({ scrollWidth: 900, clientWidth: 700, scrollLeft: 0 }),
    ).toEqual({ overflowing: true, canLeft: false, canRight: true });
    // 1px short of the left edge still counts as the edge.
    expect(
      tabStripEdges({ scrollWidth: 900, clientWidth: 700, scrollLeft: 1 }),
    ).toEqual({ overflowing: true, canLeft: false, canRight: true });
  });

  it("enables both chevrons mid-scroll and disables the right one at the end", () => {
    expect(
      tabStripEdges({ scrollWidth: 1400, clientWidth: 700, scrollLeft: 350 }),
    ).toEqual({ overflowing: true, canLeft: true, canRight: true });
    expect(
      tabStripEdges({ scrollWidth: 1400, clientWidth: 700, scrollLeft: 700 }),
    ).toEqual({ overflowing: true, canLeft: true, canRight: false });
    // 1px short of the end still counts as the end.
    expect(
      tabStripEdges({ scrollWidth: 1400, clientWidth: 700, scrollLeft: 699 }),
    ).toEqual({ overflowing: true, canLeft: true, canRight: false });
    expect(
      tabStripEdges({ scrollWidth: 1400, clientWidth: 700, scrollLeft: 697.5 }),
    ).toEqual({ overflowing: true, canLeft: true, canRight: true });
  });

  it("hides the chevrons when the strip has no width", () => {
    expect(
      tabStripEdges({ scrollWidth: 900, clientWidth: 0, scrollLeft: 50 }),
    ).toEqual({ overflowing: false, canLeft: false, canRight: false });
  });
});
