import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, refreshAuthAndRetry } from "./accountAuth";
import {
  isTransientError,
  isUnauthorizedError,
  sleep,
  ZOOM_API_BASE,
} from "./zoomHelpers";

// Runs `worker` over `items`, at most `concurrency` at once. Every meeting
// found in the window needs one Get Meeting call (occurrences for recurring
// ones, invitees for all of them) — firing all of them simultaneously on an
// account with many meetings would risk Zoom's rate limit on this endpoint.
export const mapWithConcurrencyLimit = async (items, concurrency, worker) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (nextIndex < items.length) {
        const index = nextIndex;
        nextIndex += 1;
        results[index] = await worker(items[index], index);
      }
    },
  );

  await Promise.all(runners);
  return results;
};

export const ZOOM_MEETING_DETAIL_CONCURRENCY = 5;
// A meeting's occurrences/invitees don't change between, say, a badge poll
// and a calendar-view fetch moments later — cached per meeting id for a few
// minutes so re-rendering the popup (or the next poll tick) doesn't refire
// one Get Meeting call per meeting every time.
const MEETING_DETAIL_CACHE_TTL_MS = 5 * 60 * 1000;
const meetingDetailCache = new Map(); // `${accountId}:${meetingId}` -> { expiresAt, detail }

// Get Meeting (GET /meetings/{meetingId}) is the only place two things live
// that List Meetings doesn't return at all:
//  - a recurring (type 8) series' actual occurrence dates — deliberately not
//    reimplementing that expansion from the sibling `recurrence` pattern
//    (weekly_days, monthly_week, end_times, ...) ourselves, since Zoom
//    already computes it correctly and hand-rolling the same dates
//    client-side would just be a second, riskier source of truth for them;
//  - `settings.meeting_invitees`, the closest thing Zoom has to a Google/
//    Outlook attendees list (see normalizeZoomInvitees for why it's not a
//    real RSVP list).
// So every meeting gets this call now, not just recurring ones.
// Resilient per-meeting: if this call fails (rate limit, a deleted meeting,
// a transient error), only that one meeting is affected — a single-meeting
// (type 2) event still shows using its List Meetings start_time and no
// invitees; a recurring (type 8) series is dropped entirely rather than
// guessing at its dates (see the comment in zoomEventsResolve.js) — either
// way, one bad meeting never fails the whole fetch.
export const fetchZoomMeetingDetail = async (meeting, signal, accountId = DEFAULT_ACCOUNT_ID) => {
  const cacheKey = `${accountId}:${meeting.id}`;
  const cached = meetingDetailCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.detail;

  const fallback = { occurrences: null, settings: null };

  const request = () =>
    axios.get(`${ZOOM_API_BASE}/meetings/${meeting.id}`, {
      headers: getAuthHeaders("zoom", accountId),
      // Without this, `occurrences` only ever contains future instances —
      // even a plain "this month" view can need past ones (e.g. viewing
      // July on the 23rd still wants the 1st–22nd's occurrences), and
      // date-scoped searches into the past would otherwise always come up
      // empty for a recurring series no matter how far back they look.
      params: { show_previous_occurrences: true },
      signal,
    });

  // Up to 2 retries (3 attempts total) for a transient failure, with a short
  // backoff — a 401 still only ever gets the one refresh-and-retry, same as
  // everywhere else in this file.
  const attempt = async (retriesLeft) => {
    try {
      return await request();
    } catch (error) {
      if (isUnauthorizedError(error)) return refreshAuthAndRetry("zoom", accountId, request);
      if (isTransientError(error) && retriesLeft > 0) {
        await sleep(300 * 2 ** (2 - retriesLeft) + Math.random() * 200);
        return attempt(retriesLeft - 1);
      }
      throw error;
    }
  };

  try {
    const res = await attempt(2);

    meetingDetailCache.set(cacheKey, {
      expiresAt: Date.now() + MEETING_DETAIL_CACHE_TTL_MS,
      detail: res.data,
    });
    return res.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    console.log(`Unable to fetch details for Zoom meeting ${meeting.id}:`, error);
    return fallback;
  }
};
