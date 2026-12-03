import { describe, expect, it } from "vitest";
import { resolveOpenConflict, resolveSaveConflict } from "../shared/policy";

describe("open conflict policy", () => {
  it("opens normally when no tab holds the path", () => {
    expect(resolveOpenConflict({ tabFound: false, tabDirty: false, inFlight: false })).toEqual({
      action: "open",
    });
  });

  it("reloads a clean tab without asking", () => {
    expect(resolveOpenConflict({ tabFound: true, tabDirty: false, inFlight: false })).toEqual({
      action: "reload",
    });
  });

  it("asks before reloading a dirty tab", () => {
    expect(resolveOpenConflict({ tabFound: true, tabDirty: true, inFlight: false })).toEqual({
      action: "confirm-reload",
    });
  });

  it("ignores a duplicate open while a read for the same path is in flight", () => {
    expect(resolveOpenConflict({ tabFound: false, tabDirty: false, inFlight: true })).toEqual({
      action: "ignored",
    });
    expect(resolveOpenConflict({ tabFound: true, tabDirty: true, inFlight: true })).toEqual({
      action: "ignored",
    });
  });
});

describe("save conflict policy", () => {
  it("writes untitled documents without checking disk state", () => {
    expect(
      resolveSaveConflict({
        hasPath: false,
        savedMtimeMs: null,
        savedSize: null,
        diskMtimeMs: null,
        diskSize: null,
      }),
    ).toEqual({ action: "write" });
  });

  it("writes when the file on disk is unchanged since load", () => {
    expect(
      resolveSaveConflict({
        hasPath: true,
        savedMtimeMs: 1000,
        savedSize: 100,
        diskMtimeMs: 1000,
        diskSize: 100,
      }),
    ).toEqual({ action: "write" });
  });

  it("asks when the size changed although mtime stayed identical", () => {
    expect(
      resolveSaveConflict({
        hasPath: true,
        savedMtimeMs: 1000,
        savedSize: 100,
        diskMtimeMs: 1000,
        diskSize: 101,
      }),
    ).toEqual({ action: "confirm-overwrite" });
  });

  it("asks before clobbering an externally modified file", () => {
    expect(
      resolveSaveConflict({
        hasPath: true,
        savedMtimeMs: 1000,
        savedSize: 100,
        diskMtimeMs: 2000,
        diskSize: 100,
      }),
    ).toEqual({ action: "confirm-overwrite" });
  });

  it("asks before recreating a file that was deleted externally", () => {
    expect(
      resolveSaveConflict({
        hasPath: true,
        savedMtimeMs: 1000,
        savedSize: 100,
        diskMtimeMs: null,
        diskSize: null,
      }),
    ).toEqual({ action: "confirm-overwrite" });
  });

  it("writes without a false prompt when no trustworthy baseline was recorded", () => {
    // statFile failed at load/save time: there is nothing to compare against,
    // so claiming an external change would be a false positive.
    expect(
      resolveSaveConflict({
        hasPath: true,
        savedMtimeMs: null,
        savedSize: null,
        diskMtimeMs: 2000,
        diskSize: 50,
      }),
    ).toEqual({ action: "write" });
  });
});
