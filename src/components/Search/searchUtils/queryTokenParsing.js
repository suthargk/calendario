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

export const stripQuotes = (value) =>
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
// did-you-mean flow, mirroring removeQueryToken's "just cut it out"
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
