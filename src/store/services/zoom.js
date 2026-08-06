import axios from "axios";

import { SET_ZOOM_USER_AUTH, SET_ZOOM_USER_PROFILE } from "../actions";
import store from "../reducers";
import { getZoomRequestHeaders } from "./axios";
import { setStorageValue } from "./storage";
import { clearStoredAuth, getUserInfo, refreshAccessToken } from "./zoomAuth";

// Mirrors the storage key background.js reads for its own badge-fetch
// requests, which have no Redux store of their own to read the signed-in
// user's id from — see the comment above fetchZoomUserProfile below.
export const ZOOM_USER_ID_KEY = "zoom_user_id";

const ZOOM_API_BASE = "https://api.zoom.us/v2";
// Zoom's own brand blue — used as the "calendar" color for meetings shown
// alongside Google/Outlook events, since Zoom (unlike those two) has no
// concept of a calendar list to pick a color from.
const ZOOM_BRAND_COLOR = "#2D8CFF";

const isUnauthorizedError = (error) =>
  error.response && error.response.status === 401;

// No `error.response` at all (network drop, timeout) or a 429/5xx is very
// plausibly transient rather than a real problem with this specific
// meeting — most likely to happen right at extension startup, when Google,
// Outlook, and Zoom's own List Meetings + several Get Meeting calls are all
// competing for the network at once. Worth a couple of retries rather than
// only ever recovering whenever the user happens to trigger the next fetch
// (e.g. a manual resync).
const isTransientError = (error) =>
  !error.response || error.response.status === 429 || error.response.status >= 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const signOutAfterAuthFailure = async () => {
  await clearStoredAuth();
  store.dispatch({
    type: SET_ZOOM_USER_AUTH,
    payload: { isSignedIn: false, access_token: null },
  });
};

const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_ZOOM_USER_AUTH,
    payload: { isSignedIn: true, access_token: accessToken },
  });

  return request();
};

// The meetings this app ever lists (`/users/{userId}/meetings` for the
// signed-in user) are always ones that user hosts — Zoom's meeting object
// only carries an opaque `host_id`, not a display name/email, so the
// signed-in user's own profile (already in Redux) is what actually fills
// this in rather than leaving it null.
const getZoomOrganizer = () => {
  const profile = store.getState().zoomUser.profile;
  return { displayName: profile?.name || null, email: profile?.email || null, self: true };
};

// Zoom has no general attendee/RSVP list on a meeting (unlike Google/Outlook
// calendar events) — the closest thing is `settings.meeting_invitees`, an
// access-control list (who's allowed to join), only present when the
// meeting restricts entry to specific people. There's no real accept/
// decline/tentative concept behind it, so every entry is normalized as
// "accepted" rather than "needsAction" — showing it as an editable pending
// RSVP would be misleading given there's nothing to actually respond to
// (see the provider === "zoom" no-op guard on respondToEvent in
// services/index.js, which exists specifically because this has no backing
// endpoint to call).
const normalizeZoomInvitees = (invitees) => {
  const selfEmail = store.getState().zoomUser.profile?.email;

  return (invitees || []).map((invitee) => {
    const email = invitee.email;
    const self = !!email && !!selfEmail && email.toLowerCase() === selfEmail.toLowerCase();

    return { email, displayName: null, responseStatus: "accepted", self };
  });
};

// Meetings without a usable single start time — "recurring, no fixed time"
// (type 3) — have nothing to place on a calendar, so they're dropped here
// rather than shown with a misleading time.
const normalizeZoomMeeting = (meeting, attendees) => {
  const start = new Date(meeting.start_time);
  const end = new Date(start.getTime() + (meeting.duration || 0) * 60000);

  return {
    id: `zoom-${meeting.id}`,
    calendarId: "zoom",
    provider: "zoom",
    summary: meeting.topic || "",
    description: meeting.agenda || "",
    location: "",
    // Zoom's meeting object has no status field at all (unlike Google/
    // Outlook, which report "confirmed"/"tentative"/"cancelled" on every
    // event) — left blank rather than assuming "confirmed" for something
    // Zoom never actually says.
    status: "",
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    organizer: getZoomOrganizer(),
    attendees,
    hangoutLink: meeting.join_url,
    htmlLink: meeting.join_url,
    calendarColor: ZOOM_BRAND_COLOR,
    // Zoom has no calendar list of its own (see buildSearchSources in
    // searchUtils/searchExecution.js) — every meeting reads as belonging to
    // this one synthetic "Zoom" calendar, so `calendar:zoom` matches it.
    calendarName: "Zoom",
    reminders: { useDefault: false, overrides: [] },
  };
};

// One occurrence of a type-8 ("recurring, fixed time") series, from that
// meeting's own `occurrences` array — mirrors normalizeZoomMeeting but
// carries `recurringEventId` so the rest of the app (search's
// isRecurringEvent, etc.) can tell it apart from a one-off meeting the same
// way it already does for Google/Outlook series occurrences.
const normalizeZoomOccurrence = (meeting, occurrence, attendees) => {
  const start = new Date(occurrence.start_time);
  const durationMinutes = occurrence.duration ?? meeting.duration ?? 0;
  const end = new Date(start.getTime() + durationMinutes * 60000);

  return {
    id: `zoom-${meeting.id}-${occurrence.occurrence_id}`,
    calendarId: "zoom",
    provider: "zoom",
    recurringEventId: `zoom-series-${meeting.id}`,
    summary: meeting.topic || "",
    description: meeting.agenda || "",
    location: "",
    // A "deleted" occurrence is a single-instance cancellation within an
    // otherwise-active series (e.g. skipping one week's standup) — shown the
    // same way a cancelled Google/Outlook event is (still returned from the
    // fetch layer, filtered by the query-aware search/display logic), not
    // silently dropped here. Any other occurrence status is left blank, same
    // reasoning as normalizeZoomMeeting — Zoom never actually says
    // "confirmed", so nothing here should claim it did.
    status: occurrence.status === "deleted" ? "cancelled" : "",
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    organizer: getZoomOrganizer(),
    attendees,
    hangoutLink: meeting.join_url,
    htmlLink: meeting.join_url,
    calendarColor: ZOOM_BRAND_COLOR,
    // Zoom has no calendar list of its own (see buildSearchSources in
    // searchUtils/searchExecution.js) — every meeting reads as belonging to
    // this one synthetic "Zoom" calendar, so `calendar:zoom` matches it.
    calendarName: "Zoom",
    reminders: { useDefault: false, overrides: [] },
  };
};

// Runs `worker` over `items`, at most `concurrency` at once. Every meeting
// found in the window needs one Get Meeting call (occurrences for recurring
// ones, invitees for all of them) — firing all of them simultaneously on an
// account with many meetings would risk Zoom's rate limit on this endpoint.
const mapWithConcurrencyLimit = async (items, concurrency, worker) => {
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

const ZOOM_MEETING_DETAIL_CONCURRENCY = 5;
// A meeting's occurrences/invitees don't change between, say, a badge poll
// and a calendar-view fetch moments later — cached per meeting id for a few
// minutes so re-rendering the popup (or the next poll tick) doesn't refire
// one Get Meeting call per meeting every time.
const MEETING_DETAIL_CACHE_TTL_MS = 5 * 60 * 1000;
const meetingDetailCache = new Map(); // meetingId -> { expiresAt, detail }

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
// guessing at its dates (see the comment in resolveZoomEventsInWindow) —
// either way, one bad meeting never fails the whole fetch.
const fetchZoomMeetingDetail = async (meeting, signal) => {
  const cached = meetingDetailCache.get(meeting.id);
  if (cached && cached.expiresAt > Date.now()) return cached.detail;

  const fallback = { occurrences: null, settings: null };

  const request = () =>
    axios.get(`${ZOOM_API_BASE}/meetings/${meeting.id}`, {
      headers: getZoomRequestHeaders(),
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
      if (isUnauthorizedError(error)) return refreshAuthAndRetry(request);
      if (isTransientError(error) && retriesLeft > 0) {
        await sleep(300 * 2 ** (2 - retriesLeft) + Math.random() * 200);
        return attempt(retriesLeft - 1);
      }
      throw error;
    }
  };

  try {
    const res = await attempt(2);

    meetingDetailCache.set(meeting.id, {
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

// Reads the signed-in Zoom user's own id out of Redux (populated by
// fetchZoomUserProfile below) rather than the `me` convenience value the
// List Meetings path also accepts — falls back to `me` only for the brief
// window between a fresh sign-in and that profile fetch actually landing.
const getZoomUserId = () => store.getState().zoomUser.profile?.id || "me";

// Deliberately NOT passing `from`/`to` here, even though the endpoint
// accepts them: they appear to filter based on a recurring meeting's own
// stored (original/creation) start_time rather than whether the *series*
// has an occurrence in that window — a weekly meeting created outside the
// requested range disappeared from the response entirely, before ever
// reaching the per-meeting occurrence expansion below that would otherwise
// have surfaced its in-range occurrences. `type=upcoming` alone (capped at
// Zoom's own 6 months out) is what actually gets every active series back;
// the real [timeMin, timeMax] narrowing happens after occurrence expansion,
// in resolveZoomEventsInWindow's final filter.
const fetchZoomMeetingsInWindow = async ({ signal }) => {
  const meetings = [];
  let nextPageToken = "";
  const userId = getZoomUserId();

  do {
    const request = () =>
      axios.get(
        `${ZOOM_API_BASE}/users/${encodeURIComponent(userId)}/meetings`,
        {
          headers: getZoomRequestHeaders(),
          params: {
            type: "scheduled",
            page_size: 300,
            ...(nextPageToken ? { next_page_token: nextPageToken } : {}),
          },
          signal,
        },
      );

    let res;
    try {
      res = await request();
    } catch (error) {
      if (!isUnauthorizedError(error)) throw error;
      res = await refreshAuthAndRetry(request);
    }

    meetings.push(...(res.data.meetings || []));
    nextPageToken = res.data.next_page_token || "";
  } while (nextPageToken);

  return meetings;
};

// Single events (type 2) and every occurrence of each recurring (type 8)
// series, all resolved to their real dates and filtered to the precise
// [timeMin, timeMax] instant. Nothing upstream (List Meetings' own type
// scoping) is trusted to have already narrowed by date — see the comment on
// fetchZoomMeetingsInWindow — so this is the one and only real cut.
const resolveZoomEventsInWindow = async ({ timeMin, timeMax, signal }) => {
  const meetings = await fetchZoomMeetingsInWindow({ signal });

  const relevantMeetings = meetings.filter(
    (meeting) => meeting.type !== 3 && meeting.start_time,
  );

  const details = await mapWithConcurrencyLimit(
    relevantMeetings,
    ZOOM_MEETING_DETAIL_CONCURRENCY,
    (meeting) => fetchZoomMeetingDetail(meeting, signal),
  );

  const events = relevantMeetings.flatMap((meeting, index) => {
    const detail = details[index];
    const attendees = normalizeZoomInvitees(detail.settings?.meeting_invitees);

    if (meeting.type === 8) {
      // A type-8 master's own `start_time` is not a trustworthy date (it can
      // be an arbitrary placeholder, not the next/any real occurrence) — so
      // unlike normalizeZoomMeeting below, there's no safe fallback to build
      // a single event from when Get Meeting doesn't return `occurrences`
      // (a failed/rate-limited detail call, or a meeting Zoom genuinely
      // doesn't have occurrence data for). Fabricating one from start_time
      // previously showed up as a real event dated far in the future/past,
      // silently disappearing once filtered against [timeMin, timeMax] —
      // dropping the series here instead is more honest than a wrong date.
      if (!detail.occurrences?.length) return [];

      return detail.occurrences.map((occurrence) =>
        normalizeZoomOccurrence(meeting, occurrence, attendees),
      );
    }

    return [normalizeZoomMeeting(meeting, attendees)];
  });

  return events.filter((event) => {
    const start = new Date(event.start.dateTime);
    return (
      (!timeMin || start >= new Date(timeMin)) &&
      (!timeMax || start <= new Date(timeMax))
    );
  });
};

export const fetchZoomEventsForRange = async ({
  timeMin,
  timeMax,
  onCalendarProgress,
  signal,
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal });
    onCalendarProgress?.({ provider: "zoom", calendarId: "zoom", items });
    return items;
  } catch (error) {
    if (!axios.isCancel(error)) {
      onCalendarProgress?.({
        provider: "zoom",
        calendarId: "zoom",
        items: [],
        error: true,
      });
    }
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Zoom token, clearing authentication");
      await signOutAfterAuthFailure();
    }
    throw error;
  }
};

// Zoom's List Meetings endpoint has no free-text search of its own (unlike
// Google's `q` or Graph's `$filter`), so a query match is just a client-side
// substring check against the topic/agenda of the same resolved event list
// fetchZoomEventsForRange builds from.
export const searchZoomEvents = async ({
  query,
  timeMin,
  timeMax,
  onCalendarProgress,
  signal,
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal });
    const needle = (query || "").trim().toLowerCase();

    const matched = needle
      ? items.filter(
          (event) =>
            event.summary.toLowerCase().includes(needle) ||
            event.description.toLowerCase().includes(needle),
        )
      : items;

    onCalendarProgress?.({
      provider: "zoom",
      calendarId: "zoom",
      items: matched,
    });
    return matched;
  } catch (error) {
    if (!axios.isCancel(error)) {
      onCalendarProgress?.({
        provider: "zoom",
        calendarId: "zoom",
        items: [],
        error: true,
      });
    }
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Zoom token, clearing authentication");
      await signOutAfterAuthFailure();
    }
    throw error;
  }
};

export const fetchZoomUserProfile = async (accessToken) => {
  try {
    const info = await getUserInfo(accessToken);
    store.dispatch({
      type: SET_ZOOM_USER_PROFILE,
      payload: {
        id: info.id,
        name: info.name,
        email: info.email,
        picture: info.picture,
      },
    });
    // Mirrored into chrome.storage so background.js's badge fetch — which
    // has no Redux store of its own — can use the real user id too, instead
    // of the `me` convenience value.
    if (info.id) await setStorageValue(ZOOM_USER_ID_KEY, info.id);
  } catch (error) {
    console.log("Unable to fetch Zoom user profile:", error);
  }
};
