import { describe, expect, it, vi } from "vitest";

vi.mock("./accountAuth", () => ({ getAuthHeaders: vi.fn(), isUnauthorizedError: vi.fn(), refreshAuthAndRetry: vi.fn() }));

import { parseGoogleFreeBusy, parseGraphSchedule } from "./guestFreeBusy";

describe("guest free/busy", () => {
  it("reads Google's busy times, and marks calendars it can't see", () => {
    const result = parseGoogleFreeBusy(
      {
        calendars: {
          "priya@acme.com": { busy: [{ start: "2026-11-16T04:30:00Z", end: "2026-11-16T05:30:00Z" }] },
          "sam@gmail.com": { errors: [{ domain: "global", reason: "notFound" }], busy: [] },
        },
      },
      ["priya@acme.com", "sam@gmail.com", "jo@acme.com"],
    );
    expect(result[0]).toEqual({ email: "priya@acme.com", available: true, busy: [{ startMs: Date.parse("2026-11-16T04:30:00Z"), endMs: Date.parse("2026-11-16T05:30:00Z") }] });
    expect(result[1]).toMatchObject({ available: false, busy: [] });
    expect(result[2]).toMatchObject({ available: false });
  });

  it("reads Graph's schedule in UTC and skips free items", () => {
    const [entry, missing] = parseGraphSchedule(
      {
        value: [
          {
            scheduleId: "Priya@Northwind.io",
            scheduleItems: [
              { status: "busy", start: { dateTime: "2026-11-16T04:30:00.0000000", timeZone: "UTC" }, end: { dateTime: "2026-11-16T05:00:00.0000000", timeZone: "UTC" } },
              { status: "free", start: { dateTime: "2026-11-16T06:00:00.0000000", timeZone: "UTC" }, end: { dateTime: "2026-11-16T07:00:00.0000000", timeZone: "UTC" } },
            ],
          },
          { scheduleId: "x@other.com", error: { message: "Not found" } },
        ],
      },
      ["priya@northwind.io", "x@other.com"],
    );
    expect(entry.busy).toEqual([{ startMs: Date.parse("2026-11-16T04:30:00Z"), endMs: Date.parse("2026-11-16T05:00:00Z") }]);
    expect(missing.available).toBe(false);
  });
});
