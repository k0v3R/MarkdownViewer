import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("shiki", () => ({
  codeToTokens: vi.fn(),
}));

import { codeToTokens } from "shiki";
import { highlight } from "../src/viewer/CodeBlock";

const mockedCodeToTokens = vi.mocked(codeToTokens);

function fakeTokens(tag: string) {
  return { tokens: [[{ content: tag }]] };
}

describe("highlight cache", () => {
  beforeEach(() => {
    mockedCodeToTokens.mockReset();
  });

  it("evicts a failed highlight so later mounts retry (no cached rejection)", async () => {
    mockedCodeToTokens.mockRejectedValue(new Error("wasm load failed"));
    await expect(highlight("code-fail-1", "javascript")).rejects.toThrow("wasm load failed");
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(2); // primary + text fallback

    const before = mockedCodeToTokens.mock.calls.length;
    await expect(highlight("code-fail-1", "javascript")).rejects.toThrow("wasm load failed");
    // The rejected attempt was not cached: the block tried again.
    expect(mockedCodeToTokens.mock.calls.length).toBe(before + 2);
  });

  it("caches a successful highlight (primary)", async () => {
    mockedCodeToTokens.mockResolvedValue(fakeTokens("ok") as never);
    const first = await highlight("code-ok-1", "typescript");
    const second = await highlight("code-ok-1", "typescript");
    expect(second).toBe(first);
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(1);
  });

  it("uses the text fallback when the primary language fails", async () => {
    mockedCodeToTokens.mockImplementation(async (_code: string, options?: { lang?: string }) => {
      if (options?.lang === "text") return fakeTokens("fallback") as never;
      throw new Error("unknown language");
    });
    const result = await highlight("code-fallback-1", "not-a-language");
    expect(result).toEqual(fakeTokens("fallback"));
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(2);
    // Cached after a successful fallback: no further shiki calls.
    await highlight("code-fallback-1", "not-a-language");
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(2);
  });

  it("shares an in-flight request between concurrent mounts", async () => {
    let resolve!: (value: unknown) => void;
    mockedCodeToTokens.mockImplementation(
      () => new Promise((done) => { resolve = done; }) as never,
    );
    const first = highlight("code-concurrent-1", "typescript");
    const second = highlight("code-concurrent-1", "typescript");
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(1);
    resolve(fakeTokens("shared"));
    await expect(first).resolves.toEqual(fakeTokens("shared"));
    await expect(second).resolves.toEqual(fakeTokens("shared"));
  });

  it("evicts the oldest entries beyond the cache limit", async () => {
    mockedCodeToTokens.mockResolvedValue(fakeTokens("evict") as never);
    for (let index = 0; index < 101; index += 1) {
      await highlight(`evict-${index}`, "typescript");
    }
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(101);
    await highlight("evict-0", "typescript");
    // The first key was evicted, so it is highlighted again.
    expect(mockedCodeToTokens).toHaveBeenCalledTimes(102);
  });
});
