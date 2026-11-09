import dayjs from "dayjs";

import { getEventEnd, getEventStart } from "./eventHelpers";
import {
  COLOR_TEST,
  DESCRIPTION_TESTS,
  DURATION_TESTS,
  EVENT_STATUS_TESTS,
  FILETYPE_TESTS,
  hasAttendeesAwaitingResponse,
  HAS_OPERATOR_VALUES,
  hasExternalAttendees,
  LOCATION_TESTS,
  ORGANIZER_TESTS,
  PLATFORM_TESTS,
  RECURRING_TESTS,
  resolveWhenChipRange,
  RSVP_STATUS_TESTS,
  SIZE_TESTS,
  TIME_OF_DAY_TESTS,
} from "./filterFields";

// ANDs every operator chip into a single predicate: attendee: substring-
// matches an attendee's name/email, from: substring-matches the organizer's
// name/email (so "from:google" matches "alex@google.com"), has: checks the
// fixed vocabulary above. organizer/attendees are normalized identically for
// Google and Outlook events, so this reads the same regardless of provider.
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
        // calendarName is resolved from the calendar list at fetch time and
        // can be null if that calendar wasn't found there (e.g. one that's
        // since been removed) — falls back to the raw id so a query like
        // `calendar:zoom` or `calendar:primary` still matches.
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
      // time:/duration: can hold several buckets ("morning,evening" — the
      // filter sheet's "pick any" rows); an event matching any one passes.
      // Unknown values are ignored, and a chip with none known matches all.
      if (field === "time" || field === "duration") {
        const tests = field === "time" ? TIME_OF_DAY_TESTS : DURATION_TESTS;
        const known = needle.split(",").map((v) => tests[v.trim()]).filter(Boolean);
        return known.length ? known.some((test) => test(event)) : true;
      }
      if (field === "status") {
        const test = EVENT_STATUS_TESTS[needle];
        return test ? test(event) : true;
      }
      // The filter sheet's two switches. cancelled:include only lets
      // cancelled events through at all (see wantsCancelledEvents below), so
      // it never rejects anything here; declined:hide drops events you
      // declined.
      if (field === "cancelled") return true;
      if (field === "declined") {
        return needle === "hide" ? !RSVP_STATUS_TESTS.declined(event) : true;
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
// calendar view never showing them). Two escape hatches: a query asking for
// `status:cancelled` (which otherwise has nothing to check against if
// cancelled events never survive this far), and the filter sheet's "Show
// cancelled events" switch (`cancelled:include`), which keeps them alongside
// everything else.
export const wantsCancelledEvents = (chips) =>
  chips.some(
    (chip) =>
      (chip.field === "status" && chip.value.toLowerCase() === "cancelled") ||
      (chip.field === "cancelled" && chip.value.toLowerCase() === "include"),
  );
