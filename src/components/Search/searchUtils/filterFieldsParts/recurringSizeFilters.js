// `recurring:` operator values — a series occurrence carries
// `recurringEventId`; an unexpanded series master carries `recurrence`
// (see seriesKeyOf in searchPageConstants.js for the same distinction).
// Either one means "part of a series."
const isRecurringEvent = (event) => Boolean(event.recurringEventId || event.recurrence);

export const RECURRING_TESTS = {
  yes: isRecurringEvent,
  no: (event) => !isRecurringEvent(event),
};

export const RECURRING_FILTER_OPTIONS = [
  { id: "yes", labelKey: "recurringYes" },
  { id: "no", labelKey: "recurringNo" },
];

// `size:` operator values — bucketed by attendee count. Both providers
// include the signed-in user's own entry in `attendees` when they're
// formally invited/organizing alongside others, so a 1:1 meeting is 2
// entries, not 1 — an empty list means no one was invited at all (a
// personal block), not a meeting with zero attendees.
const getAttendeeCount = (event) => (event.attendees || []).length;

export const SIZE_TESTS = {
  solo: (event) => getAttendeeCount(event) === 0,
  "one-on-one": (event) => getAttendeeCount(event) === 2,
  group: (event) => getAttendeeCount(event) >= 3,
};

export const SIZE_FILTER_OPTIONS = [
  { id: "solo", labelKey: "sizeSolo" },
  { id: "one-on-one", labelKey: "sizeOneOnOne" },
  { id: "group", labelKey: "sizeGroup" },
];
