// Buckets a minute count into the same three durations FilterPanel's own
// duration buttons offer (see DURATION_TESTS in filterFields.js) — under-30
// is exclusive of 30, 30-60 is inclusive at both ends, matching how a
// meeting invited for exactly "30 min" or exactly "an hour" reads more
// naturally as "about that long" than as the strict boundary case.
const classifyMinutes = (minutes) => {
  if (minutes < 30) return "under-30";
  if (minutes <= 60) return "30-60";
  return "over-60";
};

// "under 45 min" has no exact bucket — rounds down to the nearest one that
// still satisfies "under": a 45-minute cutoff is stricter than 60, so
// 30-60 (which allows up to 60) is the honest approximation, not over-60.
const classifyUnderMinutes = (minutes) => {
  if (minutes <= 30) return "under-30";
  if (minutes <= 60) return "30-60";
  return "over-60";
};

// Mirror of classifyUnderMinutes for "over"/"more than" phrasing.
const classifyOverMinutes = (minutes) => {
  if (minutes < 30) return "under-30";
  if (minutes < 60) return "30-60";
  return "over-60";
};

const HOUR_WORD = "(?:hours?|hrs?)";
const MINUTE_WORD = "(?:minutes?|mins?|min)";

// Ordered so a qualified phrase ("under 45 min") is claimed before the bare
// numeric fallback ("45 min") gets a chance to also match the same span —
// hour-based phrases are listed first since they're the more specific unit,
// then their minute equivalents.
export const DURATION_PHRASE_RULES = [
  {
    regex: new RegExp(`\\b(?:under|less than|below)\\s+(\\d+)\\s*${HOUR_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyUnderMinutes(Number(match[1]) * 60),
    }),
  },
  {
    regex: new RegExp(`\\b(?:over|more than|above)\\s+(\\d+)\\s*${HOUR_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyOverMinutes(Number(match[1]) * 60),
    }),
  },
  {
    regex: new RegExp(`\\b(\\d+)\\s*${HOUR_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyMinutes(Number(match[1]) * 60),
    }),
  },
  {
    regex: /\bhalf\s+(?:an?\s+)?hour\b/gi,
    resolve: () => ({ field: "duration", value: "30-60" }),
  },
  {
    regex: /\ban?\s+hour\b/gi,
    resolve: () => ({ field: "duration", value: "30-60" }),
  },
  {
    regex: new RegExp(`\\b(?:under|less than|below)\\s+(\\d+)\\s*${MINUTE_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyUnderMinutes(Number(match[1])),
    }),
  },
  {
    regex: new RegExp(`\\b(?:over|more than|above)\\s+(\\d+)\\s*${MINUTE_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyOverMinutes(Number(match[1])),
    }),
  },
  {
    regex: new RegExp(`\\b(\\d+)[\\s-]?${MINUTE_WORD}\\b`, "gi"),
    resolve: (match) => ({
      field: "duration",
      value: classifyMinutes(Number(match[1])),
    }),
  },
  {
    regex: /\ball[\s-]?day\b/gi,
    resolve: () => ({ field: "duration", value: "all-day" }),
  },
];
