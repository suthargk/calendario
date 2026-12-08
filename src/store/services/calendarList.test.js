import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = {};
vi.mock("./storage", () => ({
  ENABLED_CALENDAR_IDS_KEY: "enabled_calendar_ids",
  getStorageValue: vi.fn((key, fallback = null) => Promise.resolve(key in storage ? storage[key] : fallback)),
  setStorageValue: vi.fn((key, value) => {
    storage[key] = value;
    return Promise.resolve();
  }),
}));
vi.mock("../reducers", () => ({ default: { dispatch: vi.fn(), getState: vi.fn(() => ({})) } }));
vi.mock("./accountAuth", () => ({}));
vi.mock("./userProfileAndHolidays", () => ({
  HOLIDAY_CALENDAR_ID: "en.indian#holiday@group.v.calendar.google.com",
}));

const { applyAccountCalendars } = await import("./calendarList");

const calendars = [
  { id: "me@gmail.com", primary: true },
  { id: "family@group.calendar.google.com" },
  { id: "team@company.com" },
  { id: "en.indian#holiday@group.v.calendar.google.com" },
];
const apply = () =>
  applyAccountCalendars({ provider: "google", calendars, storageKey: "enabled_calendar_ids" });

describe("applyAccountCalendars", () => {
  beforeEach(() => Object.keys(storage).forEach((key) => delete storage[key]));

  it("turns on every calendar but the holiday one for a new account", async () => {
    await apply();
    expect(storage.enabled_calendar_ids).toEqual(["me@gmail.com", "family@group.calendar.google.com", "team@company.com"]);
  });

  it("moves an account still on the old primary-only default, once", async () => {
    storage.enabled_calendar_ids = ["me@gmail.com"];
    await apply();
    expect(storage.enabled_calendar_ids).toHaveLength(3);

    // Narrowed back down to the primary calendar afterwards: kept.
    storage.enabled_calendar_ids = ["me@gmail.com"];
    await apply();
    expect(storage.enabled_calendar_ids).toEqual(["me@gmail.com"]);
  });

  it("keeps a choice the person made, dropping calendars that are gone", async () => {
    storage.enabled_calendar_ids = ["team@company.com", "deleted@group.calendar.google.com"];
    await apply();
    expect(storage.enabled_calendar_ids).toEqual(["team@company.com"]);
  });
});
