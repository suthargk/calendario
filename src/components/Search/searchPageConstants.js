import { PAST_DATE_FILTER_OPTIONS } from "./searchUtils";

export const REMOTE_SEARCH_DEBOUNCE_MS = 500;
export const SKELETON_ROW_COUNT = 5;

// The quick-filter tabs under the search bar. Each one is just a `when:`
// chip (the same one FilterPanel's Time tab writes), so a tab pick shows up
// in the input and the Filters badge like any other filter. "Upcoming" is
// the no-date-chip default — the browse page's own upcoming list, or an
// unscoped search. "Past" writes the last 30 days but also lights up for
// the panel's other past ranges, since those are all "past" to this row.
export const SEARCH_QUICK_TABS = [
  { id: "upcoming", labelKey: "searchTabUpcoming", when: null },
  { id: "today", labelKey: "today", when: "today" },
  { id: "tomorrow", labelKey: "tomorrow", when: "tomorrow" },
  { id: "this-week", labelKey: "thisWeek", when: "this-week" },
  {
    id: "past",
    labelKey: "searchTabPast",
    when: "last-30-days",
    matches: PAST_DATE_FILTER_OPTIONS.map(({ id }) => id),
  },
];

// An expanded occurrence points back to its series via `recurringEventId`.
// A series MASTER (returned unexpanded when no occurrence fell inside the
// search window — e.g. an annual event whose next date is more than the
// initial 6 months out) has no `recurringEventId` of its own, only a
// `recurrence` (RRULE) array — so it's keyed by its own id instead, which is
// exactly the value any of its occurrences' `recurringEventId` would carry.
// That keeps a lone master groupable/expandable the same way a series with
// already-known occurrences is, instead of rendering as a plain one-off row
// dated to its (possibly years-old) first occurrence.
export const seriesKeyOf = (event) => {
  const seriesId =
    event.recurringEventId || (event.recurrence ? event.id : null);
  return seriesId ? `${seriesId}-${event.calendarId || "primary"}` : null;
};

export const eventKeyOf = (event) =>
  `${event.id}-${event.calendarId || "primary"}`;
