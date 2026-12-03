import { describe, expect, it } from "vitest";
import {
  DIAGRAM_ZOOM_MAX,
  fitTransform,
  panBy,
  resetTransform,
  zoomAtPoint,
  zoomToPoint,
} from "../src/lib/diagramZoom";

describe("fitTransform", () => {
  it("scales down to fit width and centers the diagram", () => {
    expect(
      fitTransform({ x: 0, y: 0, width: 800, height: 400 }, { width: 400, height: 400 }, 0),
    ).toEqual({ scale: 0.5, x: 0, y: 100 });
  });

  it("never upscales beyond 100%", () => {
    expect(
      fitTransform({ x: 0, y: 0, width: 100, height: 100 }, { width: 400, height: 400 }, 0),
    ).toEqual({ scale: 1, x: 150, y: 150 });
  });

  it("accounts for a non-zero viewBox origin", () => {
    const fit = fitTransform(
      { x: 10, y: 20, width: 100, height: 100 },
      { width: 300, height: 300 },
      0,
    );
    expect(fit.scale).toBe(1);
    expect(fit.x).toBe(100 - 10);
    expect(fit.y).toBe(100 - 20);
  });
});

describe("resetTransform", () => {
  it("is scale 1, centered", () => {
    expect(
      resetTransform({ x: 0, y: 0, width: 200, height: 100 }, { width: 400, height: 300 }),
    ).toEqual({ scale: 1, x: 100, y: 100 });
  });
});

describe("zoomAtPoint / zoomToPoint", () => {
  it("keeps the diagram point under the cursor stationary", () => {
    const zoomed = zoomAtPoint({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 100 });
    expect(zoomed).toEqual({ scale: 2, x: -100, y: -100 });
  });

  it("uses ZCode's 0.85 / 1.18 steps", () => {
    expect(zoomAtPoint({ scale: 1, x: 0, y: 0 }, 1.18, { x: 0, y: 0 }).scale).toBeCloseTo(1.18);
    expect(zoomAtPoint({ scale: 1, x: 0, y: 0 }, 0.85, { x: 0, y: 0 }).scale).toBeCloseTo(0.85);
  });

  it("clamps the absolute scale", () => {
    expect(zoomToPoint({ scale: 1, x: 0, y: 0 }, 99, { x: 0, y: 0 }).scale).toBe(
      DIAGRAM_ZOOM_MAX,
    );
    expect(zoomToPoint({ scale: 1, x: 0, y: 0 }, 0.01, { x: 0, y: 0 }).scale).toBe(0.1);
  });
});

describe("panBy", () => {
  it("adds the screen-space delta", () => {
    expect(panBy({ scale: 2, x: 10, y: 20 }, -5, 7)).toEqual({
      scale: 2,
      x: 5,
      y: 27,
    });
  });
});
