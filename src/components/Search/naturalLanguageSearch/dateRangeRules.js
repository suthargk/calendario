import dayjs from "dayjs";

import { buildCustomDateRangeValue } from "../searchUtils/filterFields";

const MONTH_NAME_TO_INDEX = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

// Every month name/abbreviation the phrase rule below recognizes, longest
// first within each alternative isn't required — the regex is anchored on
// \b...\b, so "may" can't partially match inside "maybe" either way.
const MONTH_NAME_ALTERNATION = Object.keys(MONTH_NAME_TO_INDEX).join("|");

const monthRangeValue = (monthIndex, year) => {
  const start = dayjs().year(year).month(monthIndex).startOf("month");
  return buildCustomDateRangeValue(
    start.format("YYYY-MM-DD"),
    start.endOf("month").format("YYYY-MM-DD"),
  );
};

// "August" with no year picks whichever occurrence — this year or next —
// hasn't fully passed yet: what a person means by a bare month name is
// always the *next* one, never a month that already ended this year.
const nearestUpcomingYearFor = (monthIndex) => {
  const now = dayjs();
  const endOfThisYearsOccurrence = dayjs()
    .year(now.year())
    .month(monthIndex)
    .endOf("month");
  return endOfThisYearsOccurrence.isBefore(now) ? now.year() + 1 : now.year();
};

const calendarMonthOffsetValue = (offsetMonths) => {
  const start = dayjs().add(offsetMonths, "month").startOf("month");
  return buildCustomDateRangeValue(
    start.format("YYYY-MM-DD"),
    start.endOf("month").format("YYYY-MM-DD"),
  );
};

// Date-range phrases, longest/most-specific first so e.g. "next week" is
// claimed whole rather than leaving a stray "week" behind for some looser
// rule to mis-scan. Every `resolve` returns a `when:` chip's { field, value }
// — either one of filterFields.js's own preset ids (kept in sync with
// DATE_FILTER_OPTIONS/PAST_DATE_FILTER_OPTIONS there) or a custom
// "<from>..<to>" range built the same way FilterPanel's date picker does, so
// resolveWhenChipRange/buildChipPredicate need no changes to understand
// either shape.
export const DATE_PHRASE_RULES = [
  { regex: /\btoday\b/gi, resolve: () => ({ field: "when", value: "today" }) },
  {
    regex: /\btomorrow\b/gi,
    resolve: () => ({ field: "when", value: "tomorrow" }),
  },
  {
    regex: /\byesterday\b/gi,
    resolve: () => ({ field: "when", value: "yesterday" }),
  },
  {
    regex: /\bthis week\b/gi,
    resolve: () => ({ field: "when", value: "this-week" }),
  },
  {
    regex: /\bnext week\b/gi,
    resolve: () => ({ field: "when", value: "next-week" }),
  },
  {
    regex: /\blast week\b/gi,
    resolve: () => ({ field: "when", value: "last-week" }),
  },
  {
    regex: /\blast 30 days\b/gi,
    resolve: () => ({ field: "when", value: "last-30-days" }),
  },
  {
    regex: /\bthis month\b/gi,
    resolve: () => ({ field: "when", value: calendarMonthOffsetValue(0) }),
  },
  {
    regex: /\bnext month\b/gi,
    resolve: () => ({ field: "when", value: calendarMonthOffsetValue(1) }),
  },
  {
    regex: /\blast month\b/gi,
    resolve: () => ({ field: "when", value: calendarMonthOffsetValue(-1) }),
  },
  {
    regex: new RegExp(
      `\\b(?:in\\s+)?(${MONTH_NAME_ALTERNATION})\\b(?:\\s+(\\d{4}))?`,
      "gi",
    ),
    resolve: (match) => {
      const monthIndex = MONTH_NAME_TO_INDEX[match[1].toLowerCase()];
      const year = match[2]
        ? Number(match[2])
        : nearestUpcomingYearFor(monthIndex);
      return { field: "when", value: monthRangeValue(monthIndex, year) };
    },
  },
];
