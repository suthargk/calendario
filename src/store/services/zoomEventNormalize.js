import store from "../reducers";
import { DEFAULT_ACCOUNT_ID, selectAccount } from "../selectors/accounts";
import { getZoomOrganizer, ZOOM_BRAND_COLOR } from "./zoomHelpers";

// Zoom has no general attendee/RSVP list on a meeting (unlike Google/Outlook
// calendar events) — the closest thing is `settings.meeting_invitees`, an
// access-control list (who's allowed to join), only present when the
// meeting restricts entry to specific people. There's no real accept/
// decline/tentative concept behind it, so every entry is normalized as
// "accepted" rather than "needsAction" — showing it as an editable pending
// RSVP would be misleading given there's nothing to actually respond to
// (see the provider === "zoom" no-op guard on respondToEvent in
// eventMutations.js, which exists specifically because this has no backing
// endpoint to call).
export const normalizeZoomInvitees = (invitees, accountId = DEFAULT_ACCOUNT_ID) => {
  const selfEmail = selectAccount(store.getState(), "zoom", accountId)?.profile?.email;

  return (invitees || []).map((invitee) => {
    const email = invitee.email;
    const self = !!email && !!selfEmail && email.toLowerCase() === selfEmail.toLowerCase();

    return { email, displayName: null, responseStatus: "accepted", self };
  });
};

// Meetings without a usable single start time — "recurring, no fixed time"
// (type 3) — have nothing to place on a calendar, so they're dropped before
// reaching this (see the filter in zoomEventsResolve.js).
export const normalizeZoomMeeting = (meeting, attendees, accountId = DEFAULT_ACCOUNT_ID) => {
  const start = new Date(meeting.start_time);
  const end = new Date(start.getTime() + (meeting.duration || 0) * 60000);

  return {
    id: `zoom-${meeting.id}`,
    calendarId: "zoom",
    provider: "zoom",
    accountId,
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
    organizer: getZoomOrganizer(accountId),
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
export const normalizeZoomOccurrence = (meeting, occurrence, attendees, accountId = DEFAULT_ACCOUNT_ID) => {
  const start = new Date(occurrence.start_time);
  const durationMinutes = occurrence.duration ?? meeting.duration ?? 0;
  const end = new Date(start.getTime() + durationMinutes * 60000);

  return {
    id: `zoom-${meeting.id}-${occurrence.occurrence_id}`,
    calendarId: "zoom",
    provider: "zoom",
    accountId,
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
    organizer: getZoomOrganizer(accountId),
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
