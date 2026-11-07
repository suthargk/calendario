import { describe, expect, it } from "vitest";

import {
  getNextDueDate,
  graphRecurrenceToRule,
  matchPreset,
  normalizeRule,
  presetRule,
  ruleToGraphRecurrence,
} from "./taskRecurrence";

// 2026-10-10 is a Saturday.
const SAT = "2026-10-10";

describe("presets", () => {
  it("anchors each preset on the due date", () => {
    expect(presetRule("weekly", SAT)).toEqual({ unit: "week", interval: 1, weekdays: [6] });
    expect(presetRule("weekdays", SAT)).toEqual({ unit: "week", interval: 1, weekdays: [1, 2, 3, 4, 5] });
    expect(presetRule("monthly", SAT)).toEqual({ unit: "month", interval: 1, pattern: "date" });
  });

  it("recognizes a preset, and anything else as custom", () => {
    expect(matchPreset({ unit: "week", interval: 1, weekdays: [6] }, SAT)).toBe("weekly");
    expect(matchPreset({ unit: "week", interval: 2, weekdays: [6] }, SAT)).toBe("custom");
    expect(matchPreset({ unit: "month", interval: 1, pattern: "nthWeekday" }, SAT)).toBe("custom");
    expect(matchPreset(null, SAT)).toBeNull();
  });

  it("normalizes what it's given", () => {
    expect(normalizeRule({ unit: "week", interval: "3", weekdays: [5, 1, 5, 9] })).toEqual({
      unit: "week",
      interval: 3,
      weekdays: [1, 5],
    });
    expect(normalizeRule({ unit: "hour" })).toBeNull();
  });
});

describe("getNextDueDate", () => {
  it.each([
    ["daily", { unit: "day", interval: 1 }, SAT, "2026-10-11"],
    ["every 3 days", { unit: "day", interval: 3 }, SAT, "2026-10-13"],
    ["weekly on Sat", { unit: "week", interval: 1, weekdays: [6] }, SAT, "2026-10-17"],
    ["weekdays, from a Friday", { unit: "week", interval: 1, weekdays: [1, 2, 3, 4, 5] }, "2026-10-09", "2026-10-12"],
    ["weekdays, from a Saturday", { unit: "week", interval: 1, weekdays: [1, 2, 3, 4, 5] }, SAT, "2026-10-12"],
    ["Mon and Thu", { unit: "week", interval: 1, weekdays: [1, 4] }, "2026-10-12", "2026-10-15"],
    ["every 2 weeks on Sat", { unit: "week", interval: 2, weekdays: [6] }, SAT, "2026-10-24"],
    ["monthly on day 10", { unit: "month", interval: 1, pattern: "date" }, SAT, "2026-11-10"],
    ["monthly on day 31", { unit: "month", interval: 1, pattern: "date" }, "2026-10-31", "2026-11-30"],
    ["monthly, 2nd Saturday", { unit: "month", interval: 1, pattern: "nthWeekday" }, SAT, "2026-11-14"],
    ["monthly, last Saturday", { unit: "month", interval: 1, pattern: "lastWeekday" }, "2026-10-31", "2026-11-28"],
    ["yearly", { unit: "year", interval: 1, pattern: "date" }, SAT, "2027-10-10"],
    ["yearly on Feb 29", { unit: "year", interval: 1, pattern: "date" }, "2028-02-29", "2029-02-28"],
  ])("%s", (_, rule, due, next) => {
    expect(getNextDueDate(rule, due)).toBe(next);
  });

  it("needs a due date and a rule", () => {
    expect(getNextDueDate({ unit: "day", interval: 1 }, null)).toBeNull();
    expect(getNextDueDate(null, SAT)).toBeNull();
  });
});

describe("Graph recurrence", () => {
  it.each([
    [{ unit: "day", interval: 2 }, { type: "daily", interval: 2 }],
    [{ unit: "week", interval: 1, weekdays: [1, 5] }, { type: "weekly", interval: 1, daysOfWeek: ["monday", "friday"] }],
    [{ unit: "month", interval: 1, pattern: "date" }, { type: "absoluteMonthly", interval: 1, dayOfMonth: 10 }],
    [{ unit: "month", interval: 1, pattern: "nthWeekday" }, { type: "relativeMonthly", daysOfWeek: ["saturday"], index: "second" }],
    [{ unit: "month", interval: 1, pattern: "lastWeekday" }, { type: "relativeMonthly", daysOfWeek: ["saturday"], index: "last" }],
    [{ unit: "year", interval: 1, pattern: "date" }, { type: "absoluteYearly", dayOfMonth: 10, month: 10 }],
  ])("writes %o", (rule, pattern) => {
    const recurrence = ruleToGraphRecurrence(rule, SAT, "UTC");
    expect(recurrence.pattern).toMatchObject(pattern);
    expect(recurrence.range).toMatchObject({ type: "noEnd", startDate: SAT });
  });

  it("reads back what it writes", () => {
    [
      { unit: "day", interval: 4 },
      { unit: "week", interval: 2, weekdays: [0, 3] },
      { unit: "month", interval: 1, pattern: "date" },
      { unit: "month", interval: 3, pattern: "nthWeekday" },
      { unit: "month", interval: 1, pattern: "lastWeekday" },
      { unit: "year", interval: 1, pattern: "date" },
    ].forEach((rule) => {
      expect(graphRecurrenceToRule(ruleToGraphRecurrence(rule, SAT, "UTC"))).toEqual(rule);
    });
  });

  it("reads relative yearly and unknown patterns", () => {
    expect(
      graphRecurrenceToRule({ pattern: { type: "relativeYearly", interval: 1, index: "first", daysOfWeek: ["monday"], month: 9 } }),
    ).toEqual({ unit: "year", interval: 1, pattern: "nthWeekday" });
    expect(graphRecurrenceToRule({ pattern: { type: "hourly" } })).toBeNull();
    expect(graphRecurrenceToRule(null)).toBeNull();
  });
});
