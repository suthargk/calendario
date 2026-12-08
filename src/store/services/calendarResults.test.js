import { describe, expect, it, vi } from "vitest";

import { settleCalendars } from "./calendarResults";

const unauthorized = Object.assign(new Error("401"), { status: 401 });
const isFatal = (error) => error?.status === 401;

describe("settleCalendars", () => {
  vi.spyOn(console, "log").mockImplementation(() => {});

  it("skips a calendar that failed on its own", async () => {
    const result = await settleCalendars(
      [Promise.resolve([1, 2]), Promise.reject(new Error("Birthdays: 500")), Promise.resolve([3])],
      isFatal,
    );
    expect(result).toEqual([1, 2, 3]);
  });

  it("fails when every calendar failed", async () => {
    await expect(
      settleCalendars([Promise.reject(new Error("a")), Promise.reject(new Error("b"))], isFatal),
    ).rejects.toThrow("a");
  });

  it("fails on an account-wide error even if other calendars loaded", async () => {
    await expect(settleCalendars([Promise.resolve([1]), Promise.reject(unauthorized)], isFatal)).rejects.toBe(
      unauthorized,
    );
  });
});
