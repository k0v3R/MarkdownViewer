import { describe, expect, it } from "vitest";
import { nextUntitledName } from "../src/lib/untitled";

describe("nextUntitledName", () => {
  it("stays plain Untitled while the name is free", () => {
    expect(nextUntitledName([])).toBe("Untitled");
    expect(nextUntitledName(["Sample.md", "notes.md"])).toBe("Untitled");
  });

  it("numbers the second untitled tab", () => {
    expect(nextUntitledName(["Untitled"])).toBe("Untitled 2");
    expect(nextUntitledName(["Untitled", "Untitled 2"])).toBe("Untitled 3");
  });

  it("reuses the lowest freed number instead of duplicating an open name", () => {
    // Untitled closed, Untitled 2 still open: a new tab must not repeat
    // "Untitled 2" and must come back as plain Untitled.
    expect(nextUntitledName(["Untitled 2"])).toBe("Untitled");
    // Gap in the middle: fill the lowest free slot.
    expect(nextUntitledName(["Untitled", "Untitled 3"])).toBe("Untitled 2");
  });
});
