import { describe, expect, it, vi } from "vitest";

vi.mock("../../../store/services", () => ({ hasPeopleAccess: vi.fn(() => Promise.resolve(false)), searchPeople: vi.fn() }));
vi.mock("./askTargets", () => ({}));
vi.mock("../../../store/services/guestFreeBusy", () => ({ fetchGuestBusy: vi.fn() }));

const { contactsFromEvents, pickCalendar, repeatToTaskRule, resolveGuests } = await import("./askResolve");

const account = (provider, accountId, email, calendars) => ({
  key: `${provider}:${accountId}`,
  provider,
  accountId,
  email,
  enabledIds: [],
  allCalendars: calendars,
  writableCalendars: calendars,
});
const accounts = [
  account("google", "default", "me@gmail.com", [
    { id: "primary", summary: "me@gmail.com", primary: true },
    { id: "fam", summary: "Family" },
    { id: "p1", summary: "Personal" },
  ]),
  account("outlook", "o1", "me@acme.com", [{ id: "cal", summary: "Calendar", primary: true }, { id: "p2", summary: "Personal" }]),
];

describe("pickCalendar", () => {
  it("falls back to the default calendar when nothing is said", () => {
    expect(pickCalendar(accounts, null, null).choice.calendar.id).toBe("primary");
  });
  it("finds a calendar by name or by provider", () => {
    expect(pickCalendar(accounts, "family", null).choice.calendar.id).toBe("fam");
    expect(pickCalendar(accounts, "outlook", null).choice.calendar.id).toBe("cal");
  });
  it("asks when two calendars share a name", () => {
    expect(pickCalendar(accounts, "personal", null).options).toHaveLength(2);
  });
  it("says when it couldn't find the calendar", () => {
    const result = pickCalendar(accounts, "rota", null);
    expect(result.missed).toBe(true);
    expect(result.choice.calendar.id).toBe("primary");
  });
});

describe("guests", () => {
  const contacts = contactsFromEvents([
    { attendees: [{ email: "Priya@acme.com", displayName: "Priya Nair" }, { email: "me@acme.com", self: true }] },
    { attendees: [{ email: "priya@acme.com" }, { email: "ravi.k@acme.com", displayName: "Ravi Kumar" }, { email: "ravindra@studio.in", displayName: "Ravindra Shah" }] },
  ]);
  it("lists people from events, most frequent first, without me", () => {
    expect(contacts.map((c) => c.email)).toEqual(["priya@acme.com", "ravi.k@acme.com", "ravindra@studio.in"]);
  });
  it("resolves emails and unique names, and asks about the rest", async () => {
    const { resolved, unresolved } = await resolveGuests(
      [
        { who: "alex@acme.com", optional: false },
        { who: "Priya", optional: true },
        { who: "Ravi", optional: false },
        { who: "Zed", optional: false },
      ],
      contacts,
    );
    expect(resolved).toEqual([
      { email: "alex@acme.com", optional: false },
      { email: "priya@acme.com", name: "Priya Nair", optional: true },
    ]);
    expect(unresolved.map((guest) => [guest.who, guest.options.length])).toEqual([
      ["Ravi", 2],
      ["Zed", 0],
    ]);
  });
});

describe("repeatToTaskRule", () => {
  it("maps plan repeats onto task rules", () => {
    expect(repeatToTaskRule({ freq: "daily", interval: 3, days: [], monthly: "date" })).toEqual({ unit: "day", interval: 3 });
    expect(repeatToTaskRule({ freq: "weekly", interval: 1, days: ["MO", "TH"], monthly: "date" })).toEqual({
      unit: "week",
      interval: 1,
      weekdays: [1, 4],
    });
    expect(repeatToTaskRule({ freq: "monthly", interval: 1, days: [], monthly: "last_weekday" })).toEqual({
      unit: "month",
      interval: 1,
      pattern: "lastWeekday",
    });
  });
});
