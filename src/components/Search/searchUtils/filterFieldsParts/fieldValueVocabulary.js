import { DATE_FILTER_OPTIONS, parseCustomDateRangeValue, PAST_DATE_FILTER_OPTIONS } from "./dateRangeFilters";
import { DESCRIPTION_FILTER_OPTIONS, FILETYPE_FILTER_OPTIONS } from "./conflictsDescriptionFiletypeFilters";
import { ORGANIZER_FILTER_OPTIONS } from "./organizerExternalFilters";
import { LOCATION_FILTER_OPTIONS, VIDEO_PLATFORM_FILTER_OPTIONS } from "./platformLocationFilters";
import { EVENT_TYPE_FILTER_OPTIONS, HAS_OPERATOR_VALUES } from "./propertyFilters";
import { RECURRING_FILTER_OPTIONS, SIZE_FILTER_OPTIONS } from "./recurringSizeFilters";
import { EVENT_STATUS_FILTER_OPTIONS, RSVP_STATUS_FILTER_OPTIONS } from "./rsvpStatusFilters";
import { DURATION_FILTER_OPTIONS, TIME_OF_DAY_FILTER_OPTIONS } from "./timeAndDurationFilters";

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
