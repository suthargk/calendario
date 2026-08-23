import dayjs from "dayjs";

import { getEventEnd, getEventStart } from "./eventHelpers";
import {
  COLOR_TEST,
  DESCRIPTION_TESTS,
  DURATION_TESTS,
  EVENT_STATUS_TESTS,
  FIELD_VALUE_OPTIONS,
  FILETYPE_TESTS,
  findClosestFieldValue,
  hasAttendeesAwaitingResponse,
  hasFixedVocabulary,
  HAS_OPERATOR_VALUES,
  hasExternalAttendees,
  isKnownFieldValue,
  LOCATION_TESTS,
  ORGANIZER_TESTS,
  PLATFORM_TESTS,
  RECURRING_TESTS,
  resolveWhenChipRange,
  RSVP_STATUS_TESTS,
  SIZE_TESTS,
  TIME_OF_DAY_TESTS,
} from "./filterFields";

// Field names OPERATOR_TOKEN_RE (below) recognizes — kept as its own list so
// findTokenAtCaret can check a bare "field:" prefix the same way even before
// enough of the value has been typed for that regex to match a full token
// (it requires at least one value character).
const OPERATOR_FIELD_NAMES = [
  "attendee",
  "attendees",
  "from",
  "calendar",
  "has",
  "when",
  "time",
  "duration",
  "status",
  "rsvp",
  "awaiting",
  "recurring",
  "size",
  "platform",
  "location",
  "conflicts",
  "organizer",
  "external",
  "description",
  "filetype",
  "color",
];

// Recognizes "field:value" operator tokens anywhere in a query — e.g.
// "attendee:alex has:meeting from:google standup" — alongside plain free
// text. A value can be quoted to include spaces or a comma-separated list
// ('attendee:"Alex Kim, Sam, Priya"' — see buildChipPredicate). Exported so
// the natural-language translator (see ../naturalLanguageSearch) can mask
// out already-valid operator tokens before scanning free text for phrases —
// without that, converting a manually-typed-but-not-yet-confirmed
// "time:morning" would collide with the NL rule that also recognizes the
// bare word "morning".
export const OPERATOR_TOKEN_RE =
  /\b(attendees?|from|calendar|has|when|time|duration|status|rsvp|awaiting|recurring|size|platform|location|conflicts|organizer|external|description|filetype|color):("[^"]*"|\S+)/gi;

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

// Swaps one previously-parsed chip's exact raw token for a new one (e.g.
// "time:mornign" -> "time:morning") — the "apply this fix" half of the
// did-you-mean flow below, mirroring removeQueryToken's "just cut it out"
// approach of operating on the exact substring rather than re-serializing
// the whole query.
export const replaceQueryToken = (query, raw, nextToken) =>
  query.replace(raw, nextToken);

// The whitespace-delimited token the caret currently sits inside (or at the
// end of), split into its field/value halves if it looks like an operator
// token being typed. Used to drive the field-value autocomplete dropdown
// while the user is still mid-token — a bare "time:" (no value yet, or a
// partial one like "time:mo") has nothing for OPERATOR_TOKEN_RE to match
// (it requires at least one value character), so that regex alone can't
// tell the dropdown what to show until the user has already finished typing.
export const findTokenAtCaret = (query, caretIndex) => {
  let start = caretIndex;
  while (start > 0 && !/\s/.test(query[start - 1])) start -= 1;
  let end = caretIndex;
  while (end < query.length && !/\s/.test(query[end])) end += 1;

  const token = query.slice(start, end);
  const match = /^([a-zA-Z]+):(.*)$/.exec(token);
  if (!match) return null;

  const field = match[1].toLowerCase();
  if (!OPERATOR_FIELD_NAMES.includes(field)) return null;

  return { field, value: match[2], start, end };
};

// Same completed-token shape as parseSearchQuery's chips, but only the
// subset that should visually convert into an inline pill inside the search
// bar right now (see index.jsx) — stricter than "parses as a chip" (used
// everywhere else, for filtering/typo-detection/badge counts), which treats
// any "field:value" as complete the instant a value character follows the
// colon. That blanket rule is fine for filtering (an unrecognized value
// just matches everything — see buildChipPredicate) but would be jarring
// here: "duration:u" would snap into a pill after a single keystroke, well
// before the user finished typing "under-30".
//
// A fixed-vocabulary field (when/time/duration/...) confirms the instant
// its value exactly matches a known id — that's the "recognize as soon as
// it's valid" behavior the inline-chip UI is for. A free-text field
// (attendee:/from:/color:) has no vocabulary to validate against, so
// there's no way to tell "done typing" from "still typing" except by
// whether anything follows it in the query — it only confirms once the
// user has moved on to something else. `isProperPrefixOfAnother` guards a
// narrow edge case in has:'s vocabulary (attendee vs. attendees): without
// it, typing "has:attendee" would confirm immediately, one keystroke before
// the user could finish typing "has:attendees".
export const getConfirmedChips = (query) => {
  const chips = [];
  const re = new RegExp(OPERATOR_TOKEN_RE.source, "gi");
  let match;

  while ((match = re.exec(query))) {
    const [full, rawField, rawValue] = match;
    const field = rawField.toLowerCase();
    const value = stripQuotes(rawValue);
    if (!value) continue;

    const start = match.index;
    const end = start + full.length;
    const hasTrailingContent = end !== query.length;

    let isConfirmed;
    if (hasFixedVocabulary(field)) {
      const needle = value.toLowerCase();
      const isProperPrefixOfAnother = FIELD_VALUE_OPTIONS[field]?.some(
        (option) => option.id !== needle && option.id.startsWith(needle)
      );
      isConfirmed = isKnownFieldValue(field, value) && (!isProperPrefixOfAnother || hasTrailingContent);
    } else {
      isConfirmed = hasTrailingContent;
    }

    if (isConfirmed) chips.push({ field, value, raw: full, start, end });
  }

  return chips;
};

// The query text that isn't part of any confirmed chip (see above) — plain
// free-text words, an in-progress partial token, or a completed-but-
// unrecognized one (a typo like time:mornign, which findSuggestableChipTypos
// below still flags even though it stays plain text here rather than a
// pill). This is what the search bar's actual <input> displays and edits;
// confirmed chips render as separate pill elements before it.
export const getUnconfirmedQueryText = (query, confirmedChips) => {
  let result = "";
  let lastIndex = 0;
  confirmedChips.forEach((chip) => {
    result += query.slice(lastIndex, chip.start);
    lastIndex = chip.end;
  });
  result += query.slice(lastIndex);
  return result.replace(/\s+/g, " ").trimStart();
};

// Completed operator chips whose value doesn't match its field's fixed
// vocabulary but has a close-enough vocabulary value to suggest instead —
// surfaced as an inline "did you mean" hint rather than left as a silently-
// ignored filter (see buildChipPredicate below, which treats an
// unrecognized value as "match everything" for that field, so a typo like
// time:mornign currently fails open instead of erroring).
export const findSuggestableChipTypos = (chips) =>
  chips
    .filter(
      (chip) => hasFixedVocabulary(chip.field) && !isKnownFieldValue(chip.field, chip.value)
    )
    .map((chip) => ({ ...chip, suggestion: findClosestFieldValue(chip.field, chip.value) }))
    .filter((chip) => chip.suggestion);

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
      if (field === "calendar") {
        // calendarName is resolved from the calendar list at fetch time (see
        // normalizeGoogleEvent/normalizeOutlookEvent) and can be null if that
        // calendar wasn't found there (e.g. one that's since been removed) —
        // falls back to the raw id so a query like `calendar:zoom` or
        // `calendar:primary` still matches.
        return (
          event.calendarName?.toLowerCase().includes(needle) ||
          event.calendarId?.toLowerCase().includes(needle)
        );
      }
      if (field === "has") {
        const test = HAS_OPERATOR_VALUES[needle];
        return test ? test(event) : true;
      }
      if (field === "when") {
        const range = resolveWhenChipRange(needle);
        if (!range) return true;
        const [from, to] = range;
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
