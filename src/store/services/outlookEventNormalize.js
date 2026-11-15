import { extractGoogleMeetLink, extractZoomMeetingLink } from './meetingLinks';

const RESPONSE_STATUS_MAP = {
  none: "needsAction",
  notResponded: "needsAction",
  organizer: "accepted",
  tentativelyAccepted: "tentative",
  accepted: "accepted",
  declined: "declined",
};

const toUtcIso = (graphDateTime) =>
  graphDateTime.endsWith("Z") ? graphDateTime : `${graphDateTime}Z`;

export const normalizeOutlookEvent = (event, calendarId, selfEmail, calendarColor, calendarName, accountId = "default") => {
  const attendees = (event.attendees || []).map((attendee) => {
    const email = attendee.emailAddress?.address;
    const self =
      !!email && !!selfEmail && email.toLowerCase() === selfEmail.toLowerCase();

    // Graph only keeps each attendee's RSVP status reliably in sync inside
    // `attendees[].status` on the *organizer's* copy of the event — a
    // non-organizer's own copy doesn't get that array updated after calling
    // /accept, /decline, or /tentativelyAccept. "My own" response is instead
    // tracked on the event's top-level `responseStatus`, which is what those
    // endpoints actually update — read from there for self, so responding
    // still shows correctly after the next refetch.
    const rawResponse = self
      ? event.responseStatus?.response
      : attendee.status?.response;

    return {
      email,
      displayName: attendee.emailAddress?.name,
      responseStatus: RESPONSE_STATUS_MAP[rawResponse] || "needsAction",
      self,
    };
  });

  return {
    id: event.id,
    calendarId,
    provider: "outlook",
    // Which connected Outlook account this came from (see
    // normalizeGoogleEvent).
    accountId,
    // Graph's calendarView expands recurring series into occurrence
    // instances the same way Google's singleEvents=true does: each
    // occurrence carries `seriesMasterId` (the series' own event id) but not
    // its own `recurrence` object, which only lives on the series master.
    // Normalized to `recurringEventId` to match Google's shape so the rest
    // of the app can detect "is this recurring?" without branching on
    // provider.
    recurringEventId: event.seriesMasterId,
    // The invite's UID, shared with a Google copy of the same meeting — see
    // crossAccountDuplicates.js.
    iCalUID: event.iCalUId,
    summary: event.subject || "",
    description: event.bodyPreview || "",
    location: event.location?.displayName || "",
    status: event.isCancelled ? "cancelled" : "confirmed",
    start: { dateTime: toUtcIso(event.start.dateTime) },
    end: { dateTime: toUtcIso(event.end.dateTime) },
    organizer: {
      displayName: event.organizer?.emailAddress?.name,
      email: event.organizer?.emailAddress?.address,
      // Mirrors Google's native organizer.self, which the rest of the app
      // (e.g. an "events I organized" filter) can then read the same way
      // regardless of provider instead of branching on it.
      self:
        !!event.organizer?.emailAddress?.address &&
        !!selfEmail &&
        event.organizer.emailAddress.address.toLowerCase() === selfEmail.toLowerCase(),
    },
    attendees,
    hangoutLink:
      event.onlineMeeting?.joinUrl ||
      extractGoogleMeetLink([
        event.location?.displayName,
        event.body?.content,
        event.bodyPreview,
      ]) ||
      extractZoomMeetingLink([
        event.location?.displayName,
        event.body?.content,
        event.bodyPreview,
      ]),
    htmlLink: event.webLink,
    hasAttachments: !!event.hasAttachments,
    // Same field name/meaning as the Google half in services/index.js — the
    // calendar's own assigned color, resolved from the calendar list at
    // fetch time.
    calendarColor: calendarColor || null,
    // Same for the calendar's display name — Outlook's calendar list is
    // itself normalized to expose it as `.summary`, so this reads
    // identically to the Google half.
    calendarName: calendarName || null,
    reminders: event.isReminderOn
      ? {
          useDefault: false,
          overrides: [{ minutes: event.reminderMinutesBeforeStart }],
        }
      : { useDefault: false, overrides: [] },
  };
};
