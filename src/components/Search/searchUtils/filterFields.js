import dayjs from "dayjs";

import { getEventEnd, getEventStart, stripHtml } from "./eventHelpers";

// "Smart" search terms: typing one of these exact phrases filters by date
// range or event property instead of matching literal text, so e.g. "next
// week" finds events happening next week rather than events whose title
// contains the words "next week". Only an exact (normalized) match trips
// this — a title like "Weekly Meeting Notes" still goes through the plain
// substring match in eventMatchesQuery.
export const DATE_RANGE_KEYWORDS = {
  today: (now) => [now.startOf("day"), now.endOf("day")],
  tomorrow: (now) => [now.add(1, "day").startOf("day"), now.add(1, "day").endOf("day")],
  yesterday: (now) => [now.subtract(1, "day").startOf("day"), now.subtract(1, "day").endOf("day")],
  "this week": (now) => [now.startOf("week"), now.endOf("week")],
  "next week": (now) => [now.add(1, "week").startOf("week"), now.add(1, "week").endOf("week")],
  "last week": (now) => [
    now.subtract(1, "week").startOf("week"),
    now.subtract(1, "week").endOf("week"),
  ],
  // Rolling 30-calendar-day window ending today (inclusive), not a calendar-
  // month boundary — 29 days back + today = 30 days total.
  "last 30 days": (now) => [now.subtract(29, "day").startOf("day"), now.endOf("day")],
};

const isGoogleMeetLink = (url) => typeof url === "string" && /meet\.google\.com/i.test(url);
const isTeamsLink = (url) => typeof url === "string" && /teams\.(?:microsoft|live)\.com/i.test(url);
const isZoomLink = (url) => typeof url === "string" && /(?:^|\.)zoom\.us\//i.test(url);
const hasMeetingLink = (event) =>
  isGoogleMeetLink(event.hangoutLink) || isTeamsLink(event.hangoutLink) || isZoomLink(event.hangoutLink);
const isMeeting = (event) => Array.isArray(event.attendees) && event.attendees.length > 0;
// Google events carry an `attachments` array; Outlook only ever exposes a
// `hasAttachments` flag (the attachments themselves are a separate request).
const hasAttachments = (event) =>
  (Array.isArray(event.attachments) && event.attachments.length > 0) ||
  event.hasAttachments === true;

const PROPERTY_KEYWORDS = {
  meeting: isMeeting,
  meetings: isMeeting,
  "google meet": (event) => isGoogleMeetLink(event.hangoutLink),
  "teams meet": (event) => isTeamsLink(event.hangoutLink),
  "teams meeting": (event) => isTeamsLink(event.hangoutLink),
  "microsoft teams": (event) => isTeamsLink(event.hangoutLink),
  zoom: (event) => isZoomLink(event.hangoutLink),
  "zoom meeting": (event) => isZoomLink(event.hangoutLink),
  attachment: hasAttachments,
  attachments: hasAttachments,
  "with links": hasMeetingLink,
  "meeting with links": hasMeetingLink,
  "meetings with links": hasMeetingLink,
};

// Returns the smart filter for an already-normalized (trimmed, lowercased)
// query, or null if it's just plain text to substring-match as usual.
export const getSmartFilter = (normalizedQuery) => {
  const dateRangeFn = DATE_RANGE_KEYWORDS[normalizedQuery];
  if (dateRangeFn) {
    const [from, to] = dateRangeFn(dayjs());
    return { kind: "dateRange", from, to };
  }

  const propertyTest = PROPERTY_KEYWORDS[normalizedQuery];
  if (propertyTest) {
    return { kind: "property", test: propertyTest };
  }

  return null;
};

// Values `has:` accepts — deliberately a distinct vocabulary from
// PROPERTY_KEYWORDS above: a bare "meeting" phrase (typed alone, matched by
// getSmartFilter) means "has attendees" for backward compatibility, but the
// `has:meeting` operator chip means "has a conferencing link" — the more
// intuitive reading of that syntax, and the one shown in the reference
// design. Both providers populate `hangoutLink` (natively or recovered from
// location/body text, see meetingLinks.js) identically, so this works the
// same for Google and Outlook events.
export const HAS_OPERATOR_VALUES = {
  meeting: hasMeetingLink,
  meetings: hasMeetingLink,
  attendee: isMeeting,
  attendees: isMeeting,
  attachment: hasAttachments,
  attachments: hasAttachments,
};

// `when:` operator values, driven by FilterPanel's forward-looking date-range
// buttons — hyphenated (rather than DATE_RANGE_KEYWORDS' spaced keys) since
// an unquoted chip value can't contain a literal space.
export const DATE_FILTER_OPTIONS = [
  { id: "today", labelKey: "today", dateRangeKey: "today" },
  { id: "tomorrow", labelKey: "tomorrow", dateRangeKey: "tomorrow" },
  { id: "this-week", labelKey: "thisWeek", dateRangeKey: "this week" },
  { id: "next-week", labelKey: "nextWeek", dateRangeKey: "next week" },
];
// Same `when:` field, past-looking values — kept as a separate list so
// FilterPanel can render them under their own "Past events" heading, but
// they share DATE_FILTER_OPTIONS' single-value-per-query behavior since
// both write the same chip: picking "Yesterday" clears "Today" and vice
// versa, which is correct — a search can only have one active date range.
export const PAST_DATE_FILTER_OPTIONS = [
  { id: "yesterday", labelKey: "yesterday", dateRangeKey: "yesterday" },
  { id: "last-week", labelKey: "lastWeek", dateRangeKey: "last week" },
  { id: "last-30-days", labelKey: "last30Days", dateRangeKey: "last 30 days" },
];
export const WHEN_TO_DATE_RANGE_KEY = Object.fromEntries(
  [...DATE_FILTER_OPTIONS, ...PAST_DATE_FILTER_OPTIONS].map(({ id, dateRangeKey }) => [
    id,
    dateRangeKey,
  ])
);

// A `when:` value outside the preset vocabulary above — FilterPanel's custom
// date picker encodes an arbitrary range as "<from>..<to>" (ISO calendar
// dates, unambiguous and unquoted-chip-safe since it contains no whitespace).
const CUSTOM_DATE_RANGE_RE = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;

export const buildCustomDateRangeValue = (fromDate, toDate) => `${fromDate}..${toDate}`;

// Reads a `when:` chip value back into { from, to } ISO dates if it's a
// custom range, or null if it's one of the preset ids above (or anything
// else unrecognized) — lets FilterPanel tell which UI (preset button vs.
// date picker) should show as active without duplicating the encoding.
export const parseCustomDateRangeValue = (value) => {
  const match = CUSTOM_DATE_RANGE_RE.exec(value || "");
  return match ? { from: match[1], to: match[2] } : null;
};

// Resolves a `when:` chip's raw value (a preset id like "next-week" or a
// custom "<from>..<to>" range) into a concrete [from, to] dayjs pair, or null
// if it's unrecognized. Shared by buildChipPredicate's per-event check
// (queryParser.js) and searchProviderEvents' request-narrowing fetch
// (searchExecution.js) so the two can't drift on what a given value means.
export const resolveWhenChipRange = (value) => {
  const needle = (value || "").toLowerCase();
  const customRange = parseCustomDateRangeValue(needle);
  if (customRange) {
    return [dayjs(customRange.from).startOf("day"), dayjs(customRange.to).endOf("day")];
  }
  const dateRangeFn = DATE_RANGE_KEYWORDS[WHEN_TO_DATE_RANGE_KEY[needle]];
  return dateRangeFn ? dateRangeFn(dayjs()) : null;
};

// `has:` operator values FilterPanel's event-type buttons drive — a subset
// of HAS_OPERATOR_VALUES' vocabulary (the aliases like "meetings"/
// "attachment" exist for typed queries, not needed as separate buttons).
export const EVENT_TYPE_FILTER_OPTIONS = [
  { id: "attendees", labelKey: "meetings" },
  { id: "meeting", labelKey: "hasVideoCall" },
  { id: "attachments", labelKey: "attachments" },
];

// All-day events carry `start.date` instead of `start.dateTime` — no clock
// time to bucket by time-of-day, and their length isn't a meaningful
// duration to compare against timed events, so both filters below treat
// them as a non-match rather than e.g. always-morning or zero-length.
// A cancelled occurrence has no `start` at all, only `originalStartTime`
// (see getEventStart in eventHelpers.js) — checking that too keeps a
// cancelled timed occurrence from reading as all-day.
const isAllDayEvent = (event) =>
  !(event.start?.dateTime || event.originalStartTime?.dateTime);

// `time:` operator values — buckets by the local hour the event *starts*,
// half-open so the boundaries don't double-count (a 12:00 event is
// afternoon, not both morning and afternoon). "all-day" is its own bucket
// here too (see isAllDayEvent above) so a user filtering by time of day can
// still surface all-day events explicitly instead of them just silently
// failing every clock-time bucket.
export const TIME_OF_DAY_TESTS = {
  morning: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 6 && hour < 12;
  },
  afternoon: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 12 && hour < 17;
  },
  evening: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 17 && hour < 22;
  },
  "all-day": isAllDayEvent,
};

export const TIME_OF_DAY_FILTER_OPTIONS = [
  { id: "morning", labelKey: "timeOfDayMorning", helperKey: "timeOfDayMorningHelper" },
  { id: "afternoon", labelKey: "timeOfDayAfternoon", helperKey: "timeOfDayAfternoonHelper" },
  { id: "evening", labelKey: "timeOfDayEvening", helperKey: "timeOfDayEveningHelper" },
  { id: "all-day", labelKey: "durationAllDay", helperKey: "timeOfDayAllDayHelper" },
];

// `duration:` operator values. "all-day" is its own bucket (rather than
// e.g. an infinite duration) since an all-day event's start/end don't
// represent real clock time at all.
const getEventDurationMinutes = (event) =>
  isAllDayEvent(event)
    ? null
    : dayjs(getEventEnd(event)).diff(dayjs(getEventStart(event)), "minute");

export const DURATION_TESTS = {
  "under-30": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes < 30;
  },
  "30-60": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes >= 30 && minutes <= 60;
  },
  "over-60": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes > 60;
  },
  "all-day": isAllDayEvent,
};

export const DURATION_FILTER_OPTIONS = [
  { id: "under-30", labelKey: "durationUnder30" },
  { id: "30-60", labelKey: "duration30To60" },
  { id: "over-60", labelKey: "durationOver60" },
  { id: "all-day", labelKey: "durationAllDay" },
];

// `recurring:` operator values — a series occurrence carries
// `recurringEventId`; an unexpanded series master carries `recurrence`
// (see seriesKeyOf in index.jsx for the same distinction). Either one means
// "part of a series."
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
// formally invited/organizing alongside others (see rsvp: above), so a
// 1:1 meeting is 2 entries, not 1 — an empty list means no one was invited
// at all (a personal block), not a meeting with zero attendees.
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

// `platform:` operator values — reuses the same link detection PROPERTY_
// KEYWORDS/HAS_OPERATOR_VALUES already rely on, but checks `location` and
// `description` too (not just `hangoutLink`) since a platform not natively
// integrated with either provider (i.e. not Meet or Teams) only ever shows
// up as a plain pasted URL in one of those free-text fields, never in the
// structured field.
const textFieldsForLinkDetection = (event) => [
  event.hangoutLink,
  event.location,
  event.description,
];

export const PLATFORM_TESTS = {
  "google-meet": (event) => textFieldsForLinkDetection(event).some(isGoogleMeetLink),
  teams: (event) => textFieldsForLinkDetection(event).some(isTeamsLink),
  zoom: (event) => textFieldsForLinkDetection(event).some(isZoomLink),
};

export const VIDEO_PLATFORM_FILTER_OPTIONS = [
  { id: "google-meet", labelKey: "platformGoogleMeet" },
  { id: "teams", labelKey: "platformTeams" },
  { id: "zoom", labelKey: "platformZoom" },
];

// `location:` operator values. A location that's itself a bare URL (rather
// than a street address/room name) reads as virtual too, alongside the
// structured conferencing-link detection above — e.g. an event whose
// location field is just a Zoom/other third-party link pasted in as plain
// text, which isn't natively recognized as a specific platform the way
// Meet/Teams are, but is still clearly virtual rather than physical.
const isVirtualLocationText = (text) =>
  typeof text === "string" && /^https?:\/\//i.test(text.trim());

const hasVirtualPlatform = (event) =>
  hasMeetingLink(event) ||
  PLATFORM_TESTS["google-meet"](event) ||
  PLATFORM_TESTS.teams(event) ||
  PLATFORM_TESTS.zoom(event) ||
  isVirtualLocationText(event.location);

export const LOCATION_TESTS = {
  physical: (event) => Boolean(event.location?.trim()) && !hasVirtualPlatform(event),
  virtual: hasVirtualPlatform,
  none: (event) => !event.location?.trim() && !hasVirtualPlatform(event),
};

export const LOCATION_FILTER_OPTIONS = [
  { id: "physical", labelKey: "locationPhysical" },
  { id: "virtual", labelKey: "locationVirtual" },
  { id: "none", labelKey: "locationNone" },
];

// `conflicts:true` — unlike every other operator, this can't be a per-event
// test: "does this overlap with something else?" needs the *other* events
// to check against, so it's handled as a pre-filter over the whole
// candidate array (see wantsConflictsOnly in searchExecution's searchEvents)
// rather than a field buildChipPredicate recognizes. All-day events are
// excluded from both sides of the comparison — a banner spanning the whole
// day isn't a scheduling clash the way two timed meetings overlapping is.
// Sorted by start time first so the inner loop can stop as soon as it
// reaches an event starting after the current one ends, instead of an
// O(n^2) scan of every pair — with a plain-chip broad-fetch candidate set
// potentially running to hundreds of events, that difference matters.
export const findConflictingEventKeys = (events) => {
  const timed = events
    .filter((event) => !isAllDayEvent(event) && event.status !== "cancelled")
    .map((event) => ({
      key: `${event.id}-${event.calendarId || "primary"}`,
      start: dayjs(getEventStart(event)).valueOf(),
      end: dayjs(getEventEnd(event)).valueOf(),
    }))
    .sort((a, b) => a.start - b.start);

  const conflicting = new Set();
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length && timed[j].start < timed[i].end; j++) {
      conflicting.add(timed[i].key);
      conflicting.add(timed[j].key);
    }
  }
  return conflicting;
};

// `description:` operator values — whether the event has a non-empty
// description/agenda, stripped of HTML markup first so a description that's
// just empty tags (e.g. "<p></p>", which some clients write for a
// technically-non-empty-but-visually-blank body) doesn't count as content.
const hasDescription = (event) => Boolean(stripHtml(event.description || "").trim());

export const DESCRIPTION_TESTS = {
  yes: hasDescription,
  no: (event) => !hasDescription(event),
};

export const DESCRIPTION_FILTER_OPTIONS = [
  { id: "yes", labelKey: "descriptionYes" },
  { id: "no", labelKey: "descriptionNo" },
];

// `filetype:` operator values — Google-only in practice: Google inlines
// each attachment's `mimeType` on the event itself, but Graph only ever
// exposes a bare `hasAttachments` boolean on an Outlook event (the actual
// attachment list, with any type info, is a separate per-event request —
// see the comment on normalizeOutlookAttachment in outlook.js) — too
// expensive to fetch per candidate during a search. An Outlook event with
// attachments just won't match any of these buckets, a known, honest
// limitation rather than a bug.
const FILETYPE_MIME_PATTERNS = {
  docs: /google-apps\.document|wordprocessingml|msword/i,
  slides: /google-apps\.presentation|presentationml|ms-powerpoint/i,
  pdf: /pdf/i,
};

export const FILETYPE_TESTS = Object.fromEntries(
  Object.entries(FILETYPE_MIME_PATTERNS).map(([id, pattern]) => [
    id,
    (event) => (event.attachments || []).some((attachment) => pattern.test(attachment.mimeType || "")),
  ])
);

export const FILETYPE_FILTER_OPTIONS = [
  { id: "docs", labelKey: "filetypeDocs" },
  { id: "slides", labelKey: "filetypeSlides" },
  { id: "pdf", labelKey: "filetypePdf" },
];

// `color:` operator values — the *calendar's* assigned color (see
// calendarColor on the normalized event, set in store/services/index.js and
// outlook.js from the calendar list at fetch time), not a per-event
// override. FilterPanel used to derive its own buttons from whatever
// distinct colors exist among the user's calendars; the typed `color:`
// operator itself is unaffected by that UI decision.
export const COLOR_TEST = (event, hex) => event.calendarColor?.toLowerCase() === hex;

// `rsvp:` operator values — the signed-in user's own response, read off
// their own attendee entry (Google natively marks it `self: true`; Outlook
// events get the same flag at normalization time in outlook.js). An event
// with no self attendee at all (e.g. a solo event with no invitees) matches
// none of these buckets, "not responded" included — there's nothing to
// respond to, so it shouldn't read as an unanswered invite.
const getSelfAttendee = (event) => (event.attendees || []).find((attendee) => attendee.self);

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

// `awaiting:true` — events the signed-in user organized where at least one
// other attendee hasn't replied yet. isOrganizedByMe relies on
// organizer.self, which (like attendee.self above) both providers now set.
const isOrganizedByMe = (event) => Boolean(event.organizer?.self);

export const hasAttendeesAwaitingResponse = (event) =>
  isOrganizedByMe(event) &&
  (event.attendees || []).some(
    (attendee) =>
      !attendee.self && (attendee.responseStatus === "needsAction" || !attendee.responseStatus)
  );

// `organizer:` operator values — reuses isOrganizedByMe above.
export const ORGANIZER_TESTS = {
  me: isOrganizedByMe,
  others: (event) => !isOrganizedByMe(event),
};

export const ORGANIZER_FILTER_OPTIONS = [
  { id: "me", labelKey: "organizedByMe" },
  { id: "others", labelKey: "invitedByOthers" },
];

// Every field whose value comes from a fixed vocabulary rather than free
// text (attendee:/from:/color: — anything goes there, so there's nothing to
// autocomplete or flag as a typo). Reuses the same *_FILTER_OPTIONS arrays
// FilterPanel renders as buttons, so a suggestion's label is always the
// exact translated text the user would also see there. true/false aren't
// rendered as buttons anywhere (the panel exposes these three as plain
// toggles instead), but are listed here so a typed `awaiting:false` etc.
// isn't wrongly flagged as an unrecognized value.
const BOOLEAN_VALUE_OPTIONS = [
  { id: "true", labelKey: "booleanTrue" },
  { id: "false", labelKey: "booleanFalse" },
];

export const FIELD_VALUE_OPTIONS = {
  when: [...DATE_FILTER_OPTIONS, ...PAST_DATE_FILTER_OPTIONS],
  has: EVENT_TYPE_FILTER_OPTIONS,
  time: TIME_OF_DAY_FILTER_OPTIONS,
  duration: DURATION_FILTER_OPTIONS,
  rsvp: RSVP_STATUS_FILTER_OPTIONS,
  status: EVENT_STATUS_FILTER_OPTIONS,
  recurring: RECURRING_FILTER_OPTIONS,
  size: SIZE_FILTER_OPTIONS,
  platform: VIDEO_PLATFORM_FILTER_OPTIONS,
  location: LOCATION_FILTER_OPTIONS,
  organizer: ORGANIZER_FILTER_OPTIONS,
  description: DESCRIPTION_FILTER_OPTIONS,
  filetype: FILETYPE_FILTER_OPTIONS,
  awaiting: BOOLEAN_VALUE_OPTIONS,
  conflicts: BOOLEAN_VALUE_OPTIONS,
  external: BOOLEAN_VALUE_OPTIONS,
};

export const hasFixedVocabulary = (field) => Boolean(FIELD_VALUE_OPTIONS[field]);

// `has:` and `when:` each accept a wider vocabulary than what
// FIELD_VALUE_OPTIONS/FilterPanel offer as buttons — has:'s aliases (see
// HAS_OPERATOR_VALUES) and when:'s custom "<from>..<to>" range aren't
// suggested by autocomplete (the buttons are the canonical/discoverable
// form) but are still valid, so they shouldn't get flagged as a typo either.
export const isKnownFieldValue = (field, value) => {
  const needle = (value || "").toLowerCase();
  if (!needle) return true;
  const options = FIELD_VALUE_OPTIONS[field];
  if (options?.some((option) => option.id === needle)) return true;
  if (field === "has") return Boolean(HAS_OPERATOR_VALUES[needle]);
  if (field === "when") return Boolean(parseCustomDateRangeValue(needle));
  return !options;
};

// Suggestions for the field-value autocomplete dropdown — every vocabulary
// value whose id starts with whatever's been typed so far after the colon.
export const getFieldValueSuggestions = (field, partialValue) => {
  const options = FIELD_VALUE_OPTIONS[field];
  if (!options) return [];
  const needle = (partialValue || "").toLowerCase();
  return options.filter((option) => option.id.startsWith(needle));
};

const levenshteinDistance = (a, b) => {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist = Array.from({ length: rows }, (_, i) => {
    const row = new Array(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 1; j < cols; j++) dist[0][j] = j;

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1,
        dist[i][j - 1] + 1,
        dist[i - 1][j - 1] + cost
      );
    }
  }
  return dist[rows - 1][cols - 1];
};

// Nearest known value for a field's unrecognized input, for a "did you
// mean" suggestion — null if nothing is close enough to be worth surfacing
// (an unrelated word shouldn't get "corrected" into a random vocabulary
// value purely for being the least-bad match among a short, unrelated
// list). The threshold scales with word length since a fixed distance would
// be too lenient on short ids ("yes"/"no") and too strict on long ones.
const SUGGESTION_MAX_DISTANCE_RATIO = 0.4;

export const findClosestFieldValue = (field, value) => {
  const options = FIELD_VALUE_OPTIONS[field];
  const needle = (value || "").toLowerCase();
  if (!options || !needle) return null;

  let best = null;
  let bestDistance = Infinity;
  options.forEach(({ id }) => {
    const distance = levenshteinDistance(needle, id);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = id;
    }
  });

  if (!best || bestDistance === 0) return null;
  const maxDistance = Math.max(
    1,
    Math.ceil(Math.max(needle.length, best.length) * SUGGESTION_MAX_DISTANCE_RATIO)
  );
  return bestDistance <= maxDistance ? best : null;
};

// `external:true` — at least one other attendee's email domain differs from
// the signed-in user's own. There's no separately-stored "my email" to read
// here (searchUtils has no store/profile access) — instead it's derived
// per event from whichever of organizer.email (when self-organized) or the
// self attendee's own email is available on *that* event, which every
// event the user can see one of already carries.
const getMyEmailForEvent = (event) =>
  (isOrganizedByMe(event) ? event.organizer?.email : null) || getSelfAttendee(event)?.email || null;

const emailDomain = (email) => email?.split("@")[1]?.toLowerCase() || null;

export const hasExternalAttendees = (event) => {
  const myDomain = emailDomain(getMyEmailForEvent(event));
  if (!myDomain) return false;

  return (event.attendees || []).some((attendee) => {
    if (attendee.self) return false;
    const domain = emailDomain(attendee.email);
    return domain && domain !== myDomain;
  });
};
