import dayjs from "dayjs";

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
  // Rolling windows ending today (inclusive), not calendar boundaries —
  // 6 days back + today = 7 days total, 29 + today = 30.
  "last 7 days": (now) => [now.subtract(6, "day").startOf("day"), now.endOf("day")],
  "last 30 days": (now) => [now.subtract(29, "day").startOf("day"), now.endOf("day")],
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
  { id: "last-7-days", labelKey: "last7Days", dateRangeKey: "last 7 days" },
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
