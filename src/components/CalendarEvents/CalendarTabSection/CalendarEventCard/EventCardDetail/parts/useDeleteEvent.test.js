import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteFollowingEvents, fetchGoogleEventById } from "../../../../../../store/services";
import { deleteEventInScope } from "./useDeleteEvent";

vi.mock("../../../../../../store/services", () => ({
  deleteEvent: vi.fn(() => Promise.resolve()),
  deleteFollowingEvents: vi.fn(() => Promise.resolve()),
  fetchGoogleEventById: vi.fn(),
}));
vi.mock("../../../../../../store/reducers", () => ({ default: { getState: vi.fn(), dispatch: vi.fn() } }));
vi.mock("../../../../../../store/services/utils", () => ({ fetchEventsAPI: vi.fn() }));
vi.mock("../../../../../../utils", () => ({
  getISOReplaceMilliSeconds: (date) => date.toISOString(),
  getNormalizeRecurrenceStatusListInString: (_master, until) => `RRULE:FREQ=DAILY;UNTIL=${until}`,
}));

beforeEach(() => vi.clearAllMocks());

// vitest.config.js runs these in America/New_York.
describe('deleteEventInScope — "this and following"', () => {
  const outlookOccurrence = (utcStart) => ({
    id: "occ",
    provider: "outlook",
    accountId: "default",
    recurringEventId: "series",
    start: { dateTime: utcStart },
  });

  it("cuts an Outlook series at the occurrence's own local date", async () => {
    // 21:00 EDT on Oct 21 is already Oct 22 in UTC, as Outlook times are held.
    await deleteEventInScope({
      event: outlookOccurrence("2026-10-22T01:00:00.0000000Z"),
      scope: "this_and_following_events",
    });
    expect(deleteFollowingEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "outlook",
        eventId: "series",
        occurrenceId: "occ",
        occurrenceDate: "2026-10-21",
      }),
    );
  });

  it("cuts a Google series just before the occurrence, wherever the strip is", async () => {
    fetchGoogleEventById.mockResolvedValue({ start: { dateTime: "2026-10-01T09:00:00-04:00" } });
    await deleteEventInScope({
      event: {
        id: "series_20261024",
        provider: "google",
        calendarId: "primary",
        recurringEventId: "series",
        start: { dateTime: "2026-10-24T09:00:00-04:00" },
      },
      scope: "this_and_following_events",
    });
    expect(deleteFollowingEvents.mock.calls[0][0].recurrenceCondition).toEqual([
      "RRULE:FREQ=DAILY;UNTIL=2026-10-23T13:00:00.000Z",
    ]);
  });

  it("uses a moved Google occurrence's original slot", async () => {
    fetchGoogleEventById.mockResolvedValue({ start: { dateTime: "2026-10-01T09:00:00-04:00" } });
    await deleteEventInScope({
      event: {
        id: "series_20261024",
        provider: "google",
        recurringEventId: "series",
        originalStartTime: { dateTime: "2026-10-24T09:00:00-04:00" },
        start: { dateTime: "2026-10-26T15:00:00-04:00" },
      },
      scope: "this_and_following_events",
    });
    expect(deleteFollowingEvents.mock.calls[0][0].recurrenceCondition[0]).toContain("2026-10-23T13:00");
  });
});
