import { describe, expect, it, vi } from "vitest";

import { collectPages } from "./pagination";

describe("collectPages", () => {
  it("follows cursors to the last page", async () => {
    const pages = { undefined: { items: [1, 2], next: "p2" }, p2: { items: [3], next: "p3" }, p3: { items: [4] } };
    const fetchPage = vi.fn(async (cursor) => pages[cursor]);
    await expect(collectPages(fetchPage)).resolves.toEqual([1, 2, 3, 4]);
    expect(fetchPage.mock.calls.map(([cursor]) => cursor)).toEqual([undefined, "p2", "p3"]);
  });

  it("stops at the page cap", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetchPage = vi.fn(async () => ({ items: ["x"], next: "again" }));
    await expect(collectPages(fetchPage, 3)).resolves.toEqual(["x", "x", "x"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    log.mockRestore();
  });

  it("propagates a failing page", async () => {
    const fetchPage = vi.fn(async (cursor) => {
      if (cursor) throw new Error("page 2 failed");
      return { items: [1], next: "p2" };
    });
    await expect(collectPages(fetchPage)).rejects.toThrow("page 2 failed");
  });
});
