import { FIELD_VALUE_OPTIONS, findClosestFieldValue, hasFixedVocabulary, isKnownFieldValue } from "./filterFields";
import { OPERATOR_TOKEN_RE, stripQuotes } from "./queryTokenParsing";

// Same completed-token shape as parseSearchQuery's chips, but only the
// subset that should visually convert into an inline pill inside the search
// bar right now (see SearchChipInputRow.jsx) — stricter than "parses as a
// chip" (used everywhere else, for filtering/typo-detection/badge counts),
// which treats any "field:value" as complete the instant a value character
// follows the colon. That blanket rule is fine for filtering (an
// unrecognized value just matches everything — see buildChipPredicate) but
// would be jarring here: "duration:u" would snap into a pill after a single
// keystroke, well before the user finished typing "under-30".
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
// ignored filter (see buildChipPredicate, which treats an unrecognized
// value as "match everything" for that field, so a typo like time:mornign
// currently fails open instead of erroring).
export const findSuggestableChipTypos = (chips) =>
  chips
    .filter(
      (chip) => hasFixedVocabulary(chip.field) && !isKnownFieldValue(chip.field, chip.value)
    )
    .map((chip) => ({ ...chip, suggestion: findClosestFieldValue(chip.field, chip.value) }))
    .filter((chip) => chip.suggestion);
