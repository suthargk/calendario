import dayjs from "dayjs";

import { getEventEnd, getEventStart } from "./eventHelpers";
import {
  COLOR_TEST,
  DATE_RANGE_KEYWORDS,
  DESCRIPTION_TESTS,
  DURATION_TESTS,
  EVENT_STATUS_TESTS,
  FILETYPE_TESTS,
  hasAttendeesAwaitingResponse,
  HAS_OPERATOR_VALUES,
  hasExternalAttendees,
  LOCATION_TESTS,
  ORGANIZER_TESTS,
  parseCustomDateRangeValue,
  PLATFORM_TESTS,
  RECURRING_TESTS,
  RSVP_STATUS_TESTS,
  SIZE_TESTS,
  TIME_OF_DAY_TESTS,
  WHEN_TO_DATE_RANGE_KEY,
} from "./filterFields";

// Recognizes "field:value" operator tokens anywhere in a query — e.g.
// "attendee:alex has:meeting from:google standup" — alongside plain free
// text. A value can be quoted to include spaces or a comma-separated list
// ('attendee:"Alex Kim, Sam, Priya"' — see buildChipPredicate).
const OPERATOR_TOKEN_RE =
  /\b(attendees?|from|has|when|time|duration|status|rsvp|awaiting|recurring|size|platform|location|conflicts|organizer|external|description|filetype|color):("[^"]*"|\S+)/gi;

const stripQuotes = (value) =>
  value.length >= 2 && value.startsWith('"') && value.endsWith('"')
    ? value.slice(1, -1)
    : value;

// Splits a raw query into its recognized operator chips and whatever plain
// text is left over. Each chip keeps the exact substring it was parsed from
// (`raw`) so the UI can remove just that one token via removeQueryToken
// without touching the rest of the query.
export const parseSearchQuery = (query) => {
  const chips = [];
  const text = query
    .replace(OPERATOR_TOKEN_RE, (raw, field, rawValue) => {
      const value = stripQuotes(rawValue);
      if (value) chips.push({ field: field.toLowerCase(), value, raw });
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();

  return { chips, text };
};

// Splits a raw query into segments for inline syntax highlighting inside the
// search input itself: plain text runs as-is, each recognized operator
// token as a "field" segment (the "attendee:" part) and a "value" segment
// (whatever follows the colon, quotes included) so the two can be colored
// differently. Unlike parseSearchQuery, this keeps every character
// (including whitespace) in original order and position — the caller
// overlays it directly on top of the input's own text, so it has to render
// identically or the two would visibly drift apart.
export const tokenizeQueryForHighlight = (query) => {
  const segments = [];
  let lastIndex = 0;
  // A fresh regex instance per call: reusing the shared module-level
  // OPERATOR_TOKEN_RE's `lastIndex` across an exec() loop here would corrupt
  // whatever `.replace()` call in parseSearchQuery happens to interleave
  // with it.
  const re = new RegExp(OPERATOR_TOKEN_RE.source, "gi");
  let match;

  while ((match = re.exec(query))) {
    const [full, field] = match;
    if (match.index > lastIndex) {
      segments.push({ type: "text", text: query.slice(lastIndex, match.index) });
    }
    segments.push({ type: "field", text: full.slice(0, field.length + 1) });
    segments.push({ type: "value", text: full.slice(field.length + 1) });
    lastIndex = match.index + full.length;
  }
  if (lastIndex < query.length) {
    segments.push({ type: "text", text: query.slice(lastIndex) });
  }

  return segments;
};

// Removes one previously-parsed chip's exact token from a raw query string
// (the chip row's remove button) — only the first/matching occurrence,
// leaving any other instance of the same chip untouched.
export const removeQueryToken = (query, raw) =>
  query.replace(raw, " ").replace(/\s+/g, " ").trim();

// ANDs every operator chip into a single predicate: attendee: substring-
// matches an attendee's name/email, from: substring-matches the organizer's
// name/email (so "from:google" matches "alex@google.com"), has: checks the
// fixed vocabulary above. organizer/attendees are normalized identically for
// Google and Outlook events (see store/services/index.js and outlook.js), so
// this reads the same regardless of provider.
// Splits "and"/"&"/"&&" out of an attendee value as AND terms — all of them
// have to be present, unlike a comma, which stays an OR between groups. So
// 'attendee:"gaurav and minakshi, mukesh"' is (gaurav AND minakshi) OR
// mukesh: split on commas first for the OR groups, then each group on
// and/&/&& for the AND terms within it. "&&" is tried before "&" in the
// alternation so it consumes both characters instead of splitting on the
// first and leaving a stray "&" attached to the next term; \band\b keeps a
// literal "and" from matching mid-word (e.g. a name like "Andrew").
const ATTENDEE_AND_RE = /\s*(?:&&|&|\band\b)\s*/i;

const parseAttendeeNeedleGroups = (value) =>
  value
    .split(",")
    .map((group) =>
      group
        .split(ATTENDEE_AND_RE)
        .map((term) => term.trim().toLowerCase())
        .filter(Boolean)
    )
    .filter((group) => group.length);

export const buildChipPredicate = (chips) => {
  if (!chips.length) return null;

  return (event) =>
    chips.every(({ field, value }) => {
      const needle = value.toLowerCase();
      if (field === "attendee" || field === "attendees") {
        const needleGroups = parseAttendeeNeedleGroups(value);
        if (!needleGroups.length) return true;

        const attendees = event.attendees || [];
        const attendeeHas = (person) =>
          attendees.some(
            (attendee) =>
              attendee?.email?.toLowerCase().includes(person) ||
              attendee?.displayName?.toLowerCase().includes(person)
          );

        // chips.every above still ANDs this whole chip against any other
        // operator chips in the query — this `.some` is just the OR between
        // comma-separated groups, each of which independently requires
        // every one of its own AND terms to be satisfied.
        return needleGroups.some((group) => group.every(attendeeHas));
      }
      if (field === "from") {
        return (
          event.organizer?.email?.toLowerCase().includes(needle) ||
          event.organizer?.displayName?.toLowerCase().includes(needle)
        );
      }
      if (field === "has") {
        const test = HAS_OPERATOR_VALUES[needle];
        return test ? test(event) : true;
      }
      if (field === "when") {
        const customRange = parseCustomDateRangeValue(needle);
        let from;
        let to;
        if (customRange) {
          from = dayjs(customRange.from).startOf("day");
          to = dayjs(customRange.to).endOf("day");
        } else {
          const dateRangeFn = DATE_RANGE_KEYWORDS[WHEN_TO_DATE_RANGE_KEY[needle]];
          if (!dateRangeFn) return true;
          [from, to] = dateRangeFn(dayjs());
        }
        const start = dayjs(getEventStart(event));
        const end = dayjs(getEventEnd(event));
        return start.valueOf() <= to.valueOf() && end.valueOf() >= from.valueOf();
      }
      if (field === "time") {
        const test = TIME_OF_DAY_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "duration") {
        const test = DURATION_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "status") {
        const test = EVENT_STATUS_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "rsvp") {
        const test = RSVP_STATUS_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "awaiting") {
        return needle === "true" ? hasAttendeesAwaitingResponse(event) : true;
      }
      if (field === "recurring") {
        const test = RECURRING_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "size") {
        const test = SIZE_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "platform") {
        const test = PLATFORM_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "location") {
        const test = LOCATION_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "organizer") {
        const test = ORGANIZER_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "external") {
        return needle === "true" ? hasExternalAttendees(event) : true;
      }
      if (field === "description") {
        const test = DESCRIPTION_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "filetype") {
        const test = FILETYPE_TESTS[needle];
        return test ? test(event) : true;
      }
      if (field === "color") {
        return COLOR_TEST(event, needle);
      }
      // `conflicts:` is deliberately unhandled here — see
      // findConflictingEventKeys/wantsConflictsOnly in searchExecution.js's
      // searchEvents, which pre-filters the candidate array before
      // buildChipPredicate ever runs (a per-event test has no way to see the
      // *other* events it'd need to check against).
      return true;
    });
};

// Every search excludes cancelled events by default (same as the main
// calendar view never showing them) — this is the one escape hatch, for a
// query that explicitly opted into `status:cancelled` via buildChipPredicate
// above, which otherwise has nothing to check against if cancelled events
// never survive this far.
export const wantsCancelledEvents = (chips) =>
  chips.some((chip) => chip.field === "status" && chip.value.toLowerCase() === "cancelled");
