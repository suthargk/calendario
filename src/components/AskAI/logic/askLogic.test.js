import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { normalizeChanges, normalizeEventDraft, normalizeTarget } from "../../../store/services/ai/askPlan";
import { REPEAT_TYPES } from "../../../utils/eventRecurrence";
import { answerConflicts, answerDay, answerFreeAt, answerNext, buildSearchQuery, findSlots } from "./askAnswers";
import { applyChangesToForm, buildCreateForm, computeNewTimes, firstRepeatDate, isTimeOnlyChange, repeatToForm } from "./askForms";
import { chooseEvents, rankEvents, rankTasks, scoreWords, targetWindow } from "./askMatch";
import { checkEventAction, resolveScope, strictestTier } from "./askRules";

const at = (day, hhmm) => `2026-11-${day}T${hhmm}:00`;
const ev = (id, summary, day, from, to, extra = {}) => ({
  id,
  summary,
  provider: "google",
  accountId: "default",
  calendarId: "primary",
  status: "confirmed",
  organizer: { self: true },
  start: { dateTime: at(day, from) },
  end: { dateTime: at(day, to) },
  ...extra,
});
const target = (raw) => normalizeTarget({ kind: "event", ...raw });
const NOW = dayjs(at(12, "10:20"));

const accounts = [
  {
    provider: "google",
    accountId: "default",
    allCalendars: [
      { id: "primary", accessRole: "owner" },
      { id: "team", accessRole: "reader" },
    ],
    writableCalendars: [{ id: "primary", accessRole: "owner", primary: true }],
    enabledIds: [],
  },
];

describe("scoreWords", () => {
  it("needs every word, prefers exact words, forgives one typo", () => {
    expect(scoreWords("Daily standup", "standup")).toBeGreaterThan(scoreWords("Daily standup", "stand"));
    expect(scoreWords("Daily standup", "standp")).toBeGreaterThan(0);
    expect(scoreWords("Daily standup", "standup review")).toBe(0);
    expect(scoreWords("Design review", "")).toBe(1);
  });
});

describe("rankEvents / chooseEvents", () => {
  const events = [
    ev("1", "Design review", 12, "14:00", "15:00", { attendees: [{ self: true }, { email: "mia@acme.com", displayName: "Mia" }] }),
    ev("2", "Code review hour", 18, "11:00", "12:00"),
    ev("3", "Preply lesson", 9, "18:00", "18:50"),
    ev("4", "Preply lesson", 16, "18:00", "18:50"),
    ev("5", "Cancelled thing", 12, "09:00", "10:00", { status: "cancelled" }),
  ];

  it("asks which one when two events match about as well", () => {
    const ranked = rankEvents(events, target({ words: "review" }), NOW);
    expect(chooseEvents(ranked, "one", NOW).mode).toBe("pick");
  });

  it("goes straight through when one match clearly wins", () => {
    const ranked = rankEvents(events, target({ words: "design review" }), NOW);
    const choice = chooseEvents(ranked, "one", NOW);
    expect(choice).toMatchObject({ mode: "single" });
    expect(choice.items[0].id).toBe("1");
  });

  it("filters by person and time, and skips cancelled events", () => {
    expect(rankEvents(events, target({ attendee: "mia" }), NOW).map(({ event }) => event.id)).toEqual(["1"]);
    expect(rankEvents(events, target({ time: "14:00" }), NOW)[0].event.id).toBe("1");
    expect(rankEvents(events, target({ words: "cancelled" }), NOW)).toEqual([]);
  });

  it("lists every match oldest first for 'all', and picks the next upcoming", () => {
    const ranked = rankEvents(events, target({ words: "preply" }), NOW);
    expect(chooseEvents(ranked, "all", NOW).items.map((e) => e.id)).toEqual(["3", "4"]);
    expect(chooseEvents(ranked, "next", NOW).items[0].id).toBe("4");
  });

  it("looks in a day, an open range, or nowhere in particular", () => {
    expect(targetWindow(target({ date: "2026-11-20" }), NOW).from.format("YYYY-MM-DD")).toBe("2026-11-20");
    const open = targetWindow(target({ to: "2026-11-12" }), NOW);
    expect(open.from.format("YYYY-MM-DD")).toBe("2025-11-12");
    expect(targetWindow(target({ words: "x" }), NOW)).toBeNull();
  });

  it("ranks open tasks first and can filter overdue ones", () => {
    const tasks = [
      { key: "a", title: "Buy milk", completed: true },
      { key: "b", title: "Buy milk", completed: false, dueDate: "2026-11-10" },
    ];
    expect(rankTasks(tasks, target({ words: "milk" }), "2026-11-12")[0].task.key).toBe("b");
    expect(rankTasks(tasks, target({ words: "milk", filters: ["overdue"] }), "2026-11-12")).toHaveLength(1);
  });
});

describe("checkEventAction", () => {
  it("lets the organizer edit and stops a guest", () => {
    expect(checkEventAction("edit_event", ev("1", "x", 12, "09:00", "10:00"), accounts)).toEqual({ ok: true });
    expect(
      checkEventAction("edit_event", ev("1", "x", 12, "09:00", "10:00", { organizer: { self: false } }), accounts),
    ).toEqual({ ok: false, reason: "askWhyGuest" });
  });

  it("never touches Zoom meetings or special event types", () => {
    expect(checkEventAction("delete_event", ev("1", "x", 12, "09:00", "10:00", { provider: "zoom" }), accounts).reason).toBe(
      "askWhyZoom",
    );
    expect(
      checkEventAction("edit_event", ev("1", "x", 12, "09:00", "10:00", { eventType: "focusTime" }), accounts).reason,
    ).toBe("askWhySpecialType");
  });

  it("moves calendars only for one-off Google events", () => {
    const series = ev("1", "x", 12, "09:00", "10:00", { recurringEventId: "s" });
    expect(checkEventAction("move_event", series, accounts, { moveCalendar: true }).reason).toBe("askWhySeriesMove");
  });

  it("flags deleting someone else's event, and blocks read-only calendars", () => {
    const invite = ev("1", "x", 12, "09:00", "10:00", { organizer: { self: false }, attendees: [{ self: true }] });
    expect(checkEventAction("delete_event", invite, accounts)).toEqual({ ok: true, asGuest: true });
    expect(checkEventAction("delete_event", { ...invite, calendarId: "team" }, accounts).reason).toBe("askWhyReadOnly");
  });

  it("only answers invitations", () => {
    expect(checkEventAction("rsvp", ev("1", "x", 12, "09:00", "10:00"), accounts).reason).toBe("askWhyNotInvited");
  });
});

describe("resolveScope", () => {
  const series = ev("1", "x", 12, "09:00", "10:00", { recurringEventId: "s" });
  it("uses the words when the event offers that scope", () => {
    expect(resolveScope("delete_event", series, "following")).toMatchObject({ scope: "following", ask: false });
    expect(resolveScope("edit_event", series, "all")).toMatchObject({ scope: "all", ask: false });
  });
  it("asks with 'this' preselected when vague, and swaps an edit's 'following' for 'all'", () => {
    expect(resolveScope("edit_event", series, "auto")).toMatchObject({ scope: "this", ask: true });
    expect(resolveScope("edit_event", series, "following")).toMatchObject({ scope: "all", followingUnsupported: true });
  });
  it("has no scope for a one-off event, and no 'all' for an Outlook delete", () => {
    expect(resolveScope("delete_event", ev("1", "x", 12, "09:00", "10:00"), "all").options).toEqual([]);
    expect(resolveScope("delete_event", { ...series, provider: "outlook" }, "all").options).toEqual(["this", "following"]);
  });
  it("orders tiers", () => {
    expect(strictestTier(["run", "confirm", "review"])).toBe("confirm");
  });
});

describe("repeatToForm", () => {
  const start = "2026-11-13"; // a Friday
  it("uses presets for plain rules", () => {
    expect(repeatToForm({ freq: "daily", interval: 1, days: [] }, start).type).toBe(REPEAT_TYPES.DAILY);
    expect(repeatToForm({ freq: "weekly", interval: 1, days: ["FR"] }, start).type).toBe(REPEAT_TYPES.WEEKLY);
    expect(repeatToForm({ freq: "monthly", interval: 1, days: [], monthly: "last_weekday" }, start).type).toBe(
      REPEAT_TYPES.MONTHLY_LAST,
    );
  });
  it("builds a custom rule for several days, an interval or an end", () => {
    const repeat = repeatToForm({ freq: "weekly", interval: 2, days: ["MO", "WE"], until: "2027-03-31" }, start);
    expect(repeat.type).toBe(REPEAT_TYPES.CUSTOM);
    expect(repeat.custom).toMatchObject({ unit: "week", interval: 2, weekdays: [1, 3], ends: "on", endsOn: "2027-03-31" });
  });
  it("starts a weekly rule on one of its days", () => {
    expect(firstRepeatDate("2026-11-12", { freq: "weekly", days: ["MO", "FR"] })).toBe("2026-11-13");
  });
});

describe("buildCreateForm", () => {
  const base = {
    provider: "google",
    accountId: "default",
    calendarId: "primary",
    startTime: "11:00",
    endTime: "12:00",
    timeZone: "Asia/Kolkata",
    guests: [],
    reminders: null,
  };
  it("fills times, a default hour and the Meet switch", () => {
    const form = buildCreateForm(
      normalizeEventDraft({ title: "Lunch", date: "2026-11-13", start: "13:00", video: "meet", notes: "a < b" }),
      base,
    );
    expect(form).toMatchObject({ startDate: "2026-11-13", startTime: "13:00", endTime: "14:00", addMeet: true });
    expect(form.description).toBe("<p>a &lt; b</p>");
  });
  it("runs past midnight into the next day", () => {
    const form = buildCreateForm(normalizeEventDraft({ title: "Shift", date: "2026-11-12", start: "22:00", end: "06:00" }), base);
    expect(form).toMatchObject({ endDate: "2026-11-13", endTime: "06:00" });
  });
  it("makes multi-day all-day events with an inclusive end", () => {
    const form = buildCreateForm(
      normalizeEventDraft({ title: "Offsite", date: "2026-12-08", all_day: true, end_date: "2026-12-10" }),
      base,
    );
    expect(form).toMatchObject({ allDay: true, startDate: "2026-12-08", endDate: "2026-12-10" });
  });
  it("ignores a time zone that doesn't exist", () => {
    const form = buildCreateForm(normalizeEventDraft({ title: "x", date: "2026-11-16", start: "09:00", time_zone: "Mars/Base" }), base);
    expect(form.timeZone).toBe("Asia/Kolkata");
  });
});

describe("computeNewTimes / applyChangesToForm", () => {
  const review = ev("1", "Design review", 12, "14:00", "15:00");
  const times = (changes, anchor) => {
    const { start, end } = computeNewTimes(review, normalizeChanges(changes), { anchor });
    return `${start.format("DD HH:mm")}-${end.format("DD HH:mm")}`;
  };
  it("moves to a day keeping the time, shifts, and changes the length", () => {
    expect(times({ date: "2026-11-20" })).toBe("20 14:00-20 15:00");
    expect(times({ shift: 30 })).toBe("12 14:30-12 15:30");
    expect(times({ duration: 30 })).toBe("12 14:00-12 14:30");
    expect(times({ time: "10:00" })).toBe("12 10:00-12 11:00");
    expect(times({ end: "17:00" })).toBe("12 14:00-12 17:00");
  });
  it("goes right after another event", () => {
    expect(times({ after: { words: "all hands" } }, ev("2", "All hands", 12, "16:00", "17:00"))).toBe("12 17:00-12 18:00");
  });
  it("knows a time-only change from a wider edit", () => {
    expect(isTimeOnlyChange(normalizeChanges({ shift: 30 }))).toBe(true);
    expect(isTimeOnlyChange(normalizeChanges({ shift: 30, title: "x" }))).toBe(false);
    expect(isTimeOnlyChange(normalizeChanges({ title: "x" }))).toBe(false);
  });
  it("lays guest, note and video changes over the edit form", () => {
    const form = {
      provider: "google",
      title: "Planning",
      location: "",
      description: "<p>Agenda</p>",
      guests: [{ email: "jo@acme.com", name: "Jo" }, { email: "priya@acme.com" }],
      addMeet: false,
      addTeamsMeeting: false,
      reminders: null,
      startDate: "2026-11-16",
    };
    const next = applyChangesToForm(
      form,
      normalizeChanges({ remove_guests: ["jo"], optional_guests: ["priya"], notes: "Room 4B", video: "meet" }),
      { addGuests: [{ email: "sam@acme.com", optional: false }] },
    );
    expect(next.guests).toEqual([
      { email: "priya@acme.com", optional: true },
      { email: "sam@acme.com", optional: false },
    ]);
    expect(next.description).toBe("<p>Agenda</p><p>Room 4B</p>");
    expect(next.addMeet).toBe(true);
  });
});

describe("answers", () => {
  const day = [
    ev("a", "Standup", 13, "09:30", "09:45"),
    ev("b", "Sync", 13, "15:00", "16:00"),
    ev("c", "Declined", 13, "11:00", "12:00", { attendees: [{ self: true, responseStatus: "declined" }] }),
    ev("d", "Overlap", 13, "15:30", "16:30"),
    { ...ev("e", "Holiday", 13, "00:00", "00:00"), start: { date: "2026-11-13" }, end: { date: "2026-11-14" } },
  ];
  it("finds what's next, skipping declined and all-day events", () => {
    const result = answerNext(day, dayjs(at(13, "10:00")));
    expect(result.event.id).toBe("b");
    expect(result.startsInMinutes).toBe(300);
  });
  it("says whether a moment is free", () => {
    expect(answerFreeAt(day, "2026-11-13", "15:00").free).toBe(false);
    expect(answerFreeAt(day, "2026-11-13", "11:00").free).toBe(true);
  });
  it("counts the day and its busy time inside working hours", () => {
    const result = answerDay(day, "2026-11-13");
    expect(result.count).toBe(3);
    expect(result.busyMinutes).toBe(15 + 90);
  });
  it("pairs overlapping events", () => {
    expect(answerConflicts(day).map(([a, b]) => `${a.id}${b.id}`)).toEqual(["bd"]);
  });
  it("offers free half-hour starts in the window", () => {
    const slots = findSlots(day, "2026-11-13", { from: "12:00", to: "17:00", duration: 45, now: dayjs(at(12, "10:00")) });
    expect(slots.map(({ start }) => start.format("HH:mm"))).toEqual(["12:00", "12:30", "13:00", "13:30", "14:00"]);
  });
  it("writes the search page's query syntax", () => {
    expect(buildSearchQuery({ text: "preply", from: "2026-10-01", to: "2026-10-31", attendee: "alex" })).toBe(
      'preply when:2026-10-01..2026-10-31 attendee:"alex"',
    );
  });
});
