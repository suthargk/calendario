// Recognizes "field:value" operator tokens anywhere in a query — e.g.
// "attendee:alex has:meeting from:google standup" — alongside plain free
// text. A value can be quoted to include spaces or a comma-separated list
// ('attendee:"Alex Kim, Sam, Priya"' — see buildChipPredicate).
export const OPERATOR_TOKEN_RE =
  /\b(attendees?|from|calendar|has|when|time|duration|status|rsvp|awaiting|recurring|size|platform|location|conflicts|organizer|external|description|filetype|color|cancelled|declined):("[^"]*"|\S+)/gi;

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
