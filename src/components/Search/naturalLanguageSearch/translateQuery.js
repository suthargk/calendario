import { maskExistingChipTokens, unmaskChipTokens } from "./chipTokenMasking";
import { DATE_PHRASE_RULES } from "./dateRangeRules";
import { DURATION_PHRASE_RULES } from "./durationRules";
import { KEYWORD_PHRASE_RULES } from "./keywordRules";
import { extractAttendeePhrase } from "./attendeeRule";

// Same quoting rule the rest of the chip syntax already uses (see
// buildChipPredicate/parseSearchQuery) — a value with no whitespace needs
// none, one with whitespace ("Amit and John") has to be quoted or it'd
// parse back out as two separate free-text words instead of one chip value.
const makeToken = (field, value) =>
  /\s/.test(value) ? `${field}:"${value}"` : `${field}:${value}`;

// Runs one ordered rule set over `text`, left to right, mutating the string
// as each rule claims its matches (so a later rule in the same set can never
// re-match text an earlier one already consumed — see e.g. keywordRules.js's
// attachments-before-"meeting(s)" ordering, which depends on this). A rule
// whose `resolve` returns null still consumes its match (removed as filler)
// without contributing a chip — see keywordRules.js's "meetings... with"
// case.
const applyRuleSet = (text, rules) => {
  let result = text;
  const matches = [];

  rules.forEach(({ regex, resolve }) => {
    result = result.replace(regex, (...groups) => {
      const matchArgs = groups.slice(0, -2); // drop String.replace's trailing offset/full-string args
      const resolved = resolve(matchArgs);
      if (resolved) matches.push(resolved);
      return " ";
    });
  });

  return { text: result, matches };
};

// Translates free-typed natural language into the same "field:value"
// operator syntax a hand-typed chip uses (see queryParser.js) — recognized
// phrases become chip tokens, everything else is left as plain free text.
// The caller (Search/index.jsx) splices the result back into the query the
// same way applyAutocompleteSuggestion does; getConfirmedChips then turns
// each new token into a pill on its own, with no changes needed there.
// Idempotent: translating already-translated output (or plain text with
// nothing left to recognize) returns it unchanged, since every phrase this
// recognizes is consumed the first time it's found.
export const translateNaturalLanguageQuery = (rawText) => {
  const trimmed = rawText.trim();
  if (!trimmed) return { query: rawText, matches: [] };

  // Protect any operator token the user already typed by hand (confirmed or
  // not) before scanning for natural-language phrases — see
  // chipTokenMasking.js for why this has to happen first.
  const { masked, originals } = maskExistingChipTokens(trimmed);

  let working = masked;
  let matches = [];

  [KEYWORD_PHRASE_RULES, DATE_PHRASE_RULES, DURATION_PHRASE_RULES].forEach(
    (ruleSet) => {
      const applied = applyRuleSet(working, ruleSet);
      working = applied.text;
      matches = matches.concat(applied.matches);
    },
  );

  // Attendee extraction runs last: it has to see whatever "with ..." the
  // keyword rules didn't already claim (has:attachments' own "with
  // attachments" case), and it's the one rule that isn't a straight
  // regex-in/chip-out table (see attendeeRule.js).
  const { text: afterAttendee, chip: attendeeChip } =
    extractAttendeePhrase(working);
  working = afterAttendee;
  if (attendeeChip) matches.push(attendeeChip);

  if (!matches.length) return { query: rawText, matches: [] };

  const tokens = matches.map(({ field, value }) => makeToken(field, value));
  const remainderText = working.replace(/\s+/g, " ").trim();
  const combined = remainderText
    ? `${tokens.join(" ")} ${remainderText}`
    : tokens.join(" ");

  // Trailing space guarantees the last token confirms into a chip
  // immediately (see getConfirmedChips in queryParser.js) rather than
  // waiting on the user to type something after it — applyAutocompleteSuggestion
  // relies on the exact same trick.
  return { query: `${unmaskChipTokens(combined, originals)} `, matches };
};
