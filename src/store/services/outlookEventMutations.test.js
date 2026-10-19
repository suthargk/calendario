import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteFollowingOutlookEvents } from "./outlookEventMutations";

vi.mock("axios", () => ({ default: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock("./accountAuth", () => ({
  getAuthHeaders: () => ({ Authorization: "Bearer test" }),
  handleRefreshFailure: vi.fn(),
  isUnauthorizedError: () => false,
  refreshAuthAndRetry: vi.fn(),
}));

const master = (range) => ({
  id: "series",
  originalStartTimeZone: "India Standard Time",
  recurrence: {
    pattern: { type: "daily", interval: 1 },
    range: { type: "noEnd", startDate: "2026-10-20", recurrenceTimeZone: "India Standard Time", ...range },
  },
});

// Graph: the series master, and the occurrence — in whatever zone was asked
// for with `Prefer: outlook.timezone`.
const mockGraph = ({ seriesMaster = master(), occurrenceStart, occurrenceFails = false } = {}) => {
  axios.get.mockImplementation(async (url, { headers }) => {
    if (url.endsWith("/me/events/series")) return { data: seriesMaster };
    if (occurrenceFails) throw new Error("not found");
    return { data: { id: "occ", start: { dateTime: occurrenceStart, timeZone: headers.Prefer } } };
  });
  axios.patch.mockResolvedValue({ data: {} });
  axios.delete.mockResolvedValue({ data: {} });
};

const deleteFrom = (occurrenceDate) =>
  deleteFollowingOutlookEvents({
    setIsLoading: () => {},
    seriesMasterId: "series",
    occurrenceId: "occ",
    occurrenceDate,
  });

beforeEach(() => vi.clearAllMocks());

describe("deleteFollowingOutlookEvents", () => {
  it("ends the series the day before the occurrence, as dated in the series' time zone", async () => {
    // 01:00 IST on Oct 21 — Oct 20 in UTC, which is how the app holds it.
    mockGraph({ occurrenceStart: "2026-10-21T01:00:00.0000000" });
    await deleteFrom("2026-10-20");

    const [occurrenceUrl, { headers }] = axios.get.mock.calls[1];
    expect(occurrenceUrl).toMatch(/\/me\/events\/occ$/);
    expect(headers.Prefer).toBe('outlook.timezone="India Standard Time"');
    expect(axios.patch).toHaveBeenCalledTimes(1);
    expect(axios.patch.mock.calls[0][1].recurrence.range).toEqual({
      type: "endDate",
      startDate: "2026-10-20",
      endDate: "2026-10-20",
      recurrenceTimeZone: "India Standard Time",
    });
  });

  it("deletes the whole series when cutting from its first occurrence", async () => {
    mockGraph({ occurrenceStart: "2026-10-20T01:00:00.0000000" });
    await deleteFrom("2026-10-19");
    expect(axios.patch).not.toHaveBeenCalled();
    expect(axios.delete.mock.calls[0][0]).toMatch(/\/me\/events\/series$/);
  });

  it("falls back to the app's local date when Graph can't date the occurrence", async () => {
    mockGraph({ occurrenceFails: true });
    await deleteFrom("2026-10-23");
    expect(axios.patch.mock.calls[0][1].recurrence.range.endDate).toBe("2026-10-22");
  });

  it("doesn't ask Graph for a custom time zone it can't name", async () => {
    mockGraph({
      seriesMaster: {
        ...master({ recurrenceTimeZone: undefined }),
        originalStartTimeZone: "tzone://Microsoft/Custom",
      },
      occurrenceStart: "2026-10-30T09:00:00.0000000",
    });
    await deleteFrom("2026-10-23");
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.patch.mock.calls[0][1].recurrence.range.endDate).toBe("2026-10-22");
  });
});
