import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { formatFreeTimes, freeTimesByDay } from "./availability";
import { weekInsights } from "./insights";

const at = (day, time) => `2026-11-${day}T${time}:00`;
const meeting = (id, day, from, to, extra = {}) => ({
  id,
  status: "confirmed",
  start: { dateTime: at(day, from) },
  end: { dateTime: at(day, to) },
  attendees: [{ email: "me@x.com", self: true, responseStatus: "accepted" }],
  ...extra,
});

describe("freeTimesByDay", () => {
  const events = [meeting("a", 16, "10:00", "11:00"), meeting("b", 16, "13:00", "15:00")];

  it("lists free stretches in working hours, skipping short gaps and weekends", () => {
    const days = freeTimesByDay(events, {
      from: "2026-11-14",
      to: "2026-11-16",
      minMinutes: 60,
      now: dayjs("2026-11-13T08:00"),
    });
    expect(days).toHaveLength(1);
    expect(days[0].windows.map((w) => `${w.start.format("HH:mm")}-${w.end.format("HH:mm")}`)).toEqual([
      "09:00-10:00",
      "11:00-13:00",
      "15:00-17:00",
    ]);
  });

  it("starts today's list at the next quarter hour", () => {
    const [today] = freeTimesByDay(events, { from: "2026-11-16", to: "2026-11-16", now: dayjs("2026-11-16T11:07") });
    expect(today.windows[0].start.format("HH:mm")).toBe("11:15");
  });

  it("skips declined and free-shown events", () => {
    const declined = meeting("c", 17, "09:00", "17:00", { attendees: [{ self: true, responseStatus: "declined" }] });
    const [day] = freeTimesByDay([declined], { from: "2026-11-17", to: "2026-11-17", now: dayjs("2026-11-13") });
    expect(day.windows).toHaveLength(1);
  });

  it("writes one line a day under a line naming the time zone", () => {
    const days = freeTimesByDay(events, { from: "2026-11-16", to: "2026-11-16", minMinutes: 60, now: dayjs("2026-11-13") });
    const text = formatFreeTimes(days, { locale: "en", timeFormat: "24", intro: "Free ({zone}):" });
    const [intro, line] = text.split("\n");
    expect(intro).toMatch(/^Free \(.+\):$/);
    expect(line).toMatch(/^• Mon, Nov 16: 09:00\s*–\s*10:00, 11:00\s*–\s*13:00, 15:00\s*–\s*17:00$/);
  });
});

describe("weekInsights", () => {
  const week = [
    meeting("a", 16, "09:00", "10:00", { attendees: [{ self: true }, { email: "mia@x.com", displayName: "Mia" }] }),
    meeting("b", 16, "10:00", "11:00", { attendees: [{ self: true }, { email: "mia@x.com", displayName: "Mia" }, { email: "jo@x.com" }] }),
    meeting("c", 16, "10:30", "11:30"), // overlaps b
    meeting("d", 18, "13:00", "13:30", { transparency: "transparent" }), // shown as free
  ];
  const result = weekInsights(week, { weekStart: "2026-11-15" });

  it("counts meeting time once where meetings overlap", () => {
    expect(result.meetingMinutes).toBe(150);
    expect(result.meetingCount).toBe(3);
    expect(result.days[1]).toMatchObject({ minutes: 150, count: 3 });
  });

  it("finds the busiest day, back-to-back meetings and focus blocks", () => {
    expect(result.busiest.date.format("YYYY-MM-DD")).toBe("2026-11-16");
    expect(result.backToBack).toBe(1);
    // Mon 11:30–17:00 plus four empty weekdays.
    expect(result.focusBlocks.count).toBe(5);
    expect(result.freeMinutes).toBe(5 * 480 - 150);
  });

  it("ranks the people you meet most", () => {
    expect(result.people[0]).toMatchObject({ name: "Mia", count: 2, minutes: 120 });
    expect(result.people[1]).toMatchObject({ email: "jo@x.com", count: 1 });
  });
});
