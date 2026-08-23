// `color:` operator values — the *calendar's* assigned color (see
// calendarColor on the normalized event, set from the calendar list at
// fetch time in store/services), not a per-event override. FilterPanel used
// to derive its own buttons from whatever distinct colors exist among the
// user's calendars; the typed `color:` operator itself is unaffected by
// that UI decision.
export const COLOR_TEST = (event, hex) => event.calendarColor?.toLowerCase() === hex;

// `rsvp:` operator values — the signed-in user's own response, read off
// their own attendee entry (Google natively marks it `self: true`; Outlook
// events get the same flag at normalization time). An event with no self
// attendee at all (e.g. a solo event with no invitees) matches none of
// these buckets, "not responded" included — there's nothing to respond to,
// so it shouldn't read as an unanswered invite.
export const getSelfAttendee = (event) => (event.attendees || []).find((attendee) => attendee.self);

export const RSVP_STATUS_TESTS = {
  accepted: (event) => getSelfAttendee(event)?.responseStatus === "accepted",
  declined: (event) => getSelfAttendee(event)?.responseStatus === "declined",
  tentative: (event) => getSelfAttendee(event)?.responseStatus === "tentative",
  "needs-action": (event) => {
    const self = getSelfAttendee(event);
    return Boolean(self) && (self.responseStatus === "needsAction" || !self.responseStatus);
  },
};

export const RSVP_STATUS_FILTER_OPTIONS = [
  { id: "accepted", labelKey: "rsvpStatusAccepted" },
  { id: "declined", labelKey: "rsvpStatusDeclined" },
  { id: "tentative", labelKey: "rsvpStatusTentative" },
  { id: "needs-action", labelKey: "rsvpStatusNeedsAction" },
];

// `status:` operator values — the event's own status, not the signed-in
// user's RSVP (see rsvp: above). Both providers use "confirmed"/"cancelled";
// only Google ever sets "tentative" at the event level (Outlook has no
// equivalent concept), so that bucket just won't match any Outlook event.
// Cancelled events are stripped out of every other search (see
// searchProviderEvents/fetchMoreEventOccurrences in searchExecution.js) —
// this is the one path that deliberately lets them back in.
export const EVENT_STATUS_TESTS = {
  confirmed: (event) => event.status === "confirmed",
  tentative: (event) => event.status === "tentative",
  cancelled: (event) => event.status === "cancelled",
};

export const EVENT_STATUS_FILTER_OPTIONS = [
  { id: "confirmed", labelKey: "eventStatusConfirmed" },
  { id: "tentative", labelKey: "eventStatusTentative" },
  { id: "cancelled", labelKey: "eventStatusCancelled" },
];
