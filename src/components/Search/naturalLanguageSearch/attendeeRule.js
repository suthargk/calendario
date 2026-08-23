// "with Amit", "with Amit and John", "with Amit & John" — a capitalized
// word (or run of them joined by and/&) right after "with" reads as a
// person's name. Lowercase text after "with" ("with attachments", "with
// links") is deliberately left alone here: those are handled by their own
// keyword rules (see keywordRules.js) *before* this one ever runs, and a
// bare lowercase word is too ambiguous ("with the team") to safely guess at
// as a name — better to leave it as plain free text than misfile it as an
// attendee filter.
const NAME_WORD = "[A-Z][\\p{L}'’-]*";
const ATTENDEE_RE = new RegExp(
  `\\bwith\\s+(${NAME_WORD}(?:\\s+(?:and|&)\\s+${NAME_WORD})*)`,
  "gu",
);

// Only the first "with <Name...>" in the text converts — the chip/query
// syntax has no way to express "two independent attendee filters" any more
// naturally than a hand-typed query would, and a second "with" later in a
// long sentence is more likely incidental ("standup with Amit, then lunch
// with the team") than a second deliberate filter.
export const extractAttendeePhrase = (text) => {
  let matchedNames = null;

  const remainder = text.replace(ATTENDEE_RE, (full, names) => {
    if (matchedNames) return full;
    matchedNames = names.trim();
    return " ";
  });

  if (!matchedNames) return { text, chip: null };

  return {
    text: remainder,
    chip: { field: "attendee", value: matchedNames },
  };
};
