import { describe, expect, it } from "vitest";

import { addMonths, eventMonthKeys, monthKey, monthRange } from "./monthCacheTime";

// vitest.config.js runs these in America/New_York (EDT -4 / EST -5; DST
// ends 2026-11-01, starts 2027-03-14).
describe("month keys", () => {
  it("runs in a zone with daylight saving", () => {
    expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(240);
    expect(new Date(2026, 11, 1).getTimezoneOffset()).toBe(300);
  });

  it("zero-pads and normalizes overflowing months", () => {
    expect(monthKey(2026, 9)).toBe("2026-10");
    expect(monthKey(2026, 12)).toBe("2027-01");
    expect(monthKey(2026, -1)).toBe("2025-12");
    expect(addMonths("2026-10", 17)).toBe("2028-03");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("monthRange", () => {
  it("is a half-open range from local midnight on the 1st to the next 1st", () => {
    expect(monthRange("2026-10")).toEqual({
      timeMin: "2026-10-01T04:00:00.000Z",
      timeMax: "2026-11-01T04:00:00.000Z",
    });
  });

  it("follows the local offset across DST changes", () => {
    // Starts in EDT, ends in EST.
    expect(monthRange("2026-11")).toEqual({
      timeMin: "2026-11-01T04:00:00.000Z",
      timeMax: "2026-12-01T05:00:00.000Z",
    });
    // Starts in EST, ends in EDT.
    expect(monthRange("2027-03")).toEqual({
      timeMin: "2027-03-01T05:00:00.000Z",
      timeMax: "2027-04-01T04:00:00.000Z",
    });
  });

  it("makes consecutive months meet exactly, with no gap or overlap", () => {
    expect(monthRange("2026-10").timeMax).toBe(monthRange("2026-11").timeMin);
    expect(monthRange("2026-12").timeMax).toBe(monthRange("2027-01").timeMin);
  });
});

describe("eventMonthKeys", () => {
  it("reads all-day dates as local days, end exclusive", () => {
    // Oct 31 only — its end date is Nov 1, exclusive.
    expect(eventMonthKeys({ start: { date: "2026-10-31" }, end: { date: "2026-11-01" } })).toEqual([
      "2026-10",
    ]);
    // Oct 30 – Nov 2.
    expect(eventMonthKeys({ start: { date: "2026-10-30" }, end: { date: "2026-11-03" } })).toEqual([
      "2026-10",
      "2026-11",
    ]);
  });

  it("places timed events by local time, not UTC", () => {
    // 23:30 EDT on Oct 31 is already Nov 1 in UTC.
    expect(eventMonthKeys({
      start: { dateTime: "2026-11-01T03:30:00Z" },
      end: { dateTime: "2026-11-01T03:45:00Z" },
    })).toEqual(["2026-10"]);
  });

  it("doesn't spill into the next month for an event ending exactly at midnight", () => {
    expect(eventMonthKeys({
      start: { dateTime: "2026-10-31T22:00:00-04:00" },
      end: { dateTime: "2026-11-01T00:00:00-04:00" },
    })).toEqual(["2026-10"]);
    expect(eventMonthKeys({
      start: { dateTime: "2026-11-01T00:00:00-04:00" },
      end: { dateTime: "2026-11-01T01:00:00-04:00" },
    })).toEqual(["2026-11"]);
  });

  it("covers every month of a long event, and survives missing times", () => {
    expect(eventMonthKeys({ start: { date: "2026-11-20" }, end: { date: "2027-01-05" } })).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    expect(eventMonthKeys({ start: { dateTime: "2026-10-05T10:00:00Z" } })).toEqual(["2026-10"]);
    expect(eventMonthKeys({})).toEqual([]);
  });
});
