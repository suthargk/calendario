// Single-keyword/short-phrase rules — platform, status, attachments, and
// time-of-day words that map straight onto an existing fixed-vocabulary
// operator (see FIELD_VALUE_OPTIONS in filterFields.js), plus the bare
// "meeting(s)" filler rule. Order matters: attachments/platform/status run
// before the "meeting(s)" filler so e.g. "meetings with attachments" has its
// "with attachments" claimed by the attachments rule first, leaving
// "meetings" to fall through to the filler rule on its own.
export const KEYWORD_PHRASE_RULES = [
  {
    regex: /\b(?:with\s+|has\s+)?attachments?\b/gi,
    resolve: () => ({ field: "has", value: "attachments" }),
  },
  {
    regex: /\bgoogle\s*meet\b/gi,
    resolve: () => ({ field: "platform", value: "google-meet" }),
  },
  {
    regex: /\bmicrosoft\s+teams\b/gi,
    resolve: () => ({ field: "platform", value: "teams" }),
  },
  {
    regex: /\bteams\s+meetings?\b/gi,
    resolve: () => ({ field: "platform", value: "teams" }),
  },
  {
    regex: /\bzoom\b/gi,
    resolve: () => ({ field: "platform", value: "zoom" }),
  },
  {
    regex: /\bcancell?ed\b/gi,
    resolve: () => ({ field: "status", value: "cancelled" }),
  },
  {
    regex: /\b(?:this\s+)?morning\b/gi,
    resolve: () => ({ field: "time", value: "morning" }),
  },
  {
    regex: /\bafternoon\b/gi,
    resolve: () => ({ field: "time", value: "afternoon" }),
  },
  {
    regex: /\b(?:evening|tonight)\b/gi,
    resolve: () => ({ field: "time", value: "evening" }),
  },
  // Silently removed (no chip) when it leads into "... with <name>" — the
  // attendee: chip that phrase produces already implies a meeting, so
  // there's nothing more to say; but the bare word still has to go, or it's
  // left behind as leftover free text that then gets ANDed as a literal
  // title search no real event title contains (see translateQuery.js).
  { regex: /\bmeetings?\b(?=\s+with\b)/gi, resolve: () => null },
  // Otherwise it's a real qualifier on its own — "show me meetings" means
  // "has attendees", same reading getSmartFilter already gives the bare
  // word for a plain (non-NL) query.
  {
    regex: /\bmeetings?\b/gi,
    resolve: () => ({ field: "has", value: "attendees" }),
  },
];
