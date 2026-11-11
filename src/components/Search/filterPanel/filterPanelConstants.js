import { removeQueryToken } from "../searchUtils";

// A field this panel drives (when:/has:/attendee:/from:) only ever carries
// one active chip at a time — picking a new value (or the active one again,
// to turn it off) replaces whatever chip of that field is already in the
// query rather than piling up duplicates the way freely typed text could.
export const setSingleChip = (query, field, rawValue, chipsOfField) => {
  let next = query;
  chipsOfField.forEach((chip) => {
    next = removeQueryToken(next, chip.raw);
  });

  if (rawValue) {
    const needsQuotes = /[\s,]/.test(rawValue);
    const token = `${field}:${needsQuotes ? `"${rawValue}"` : rawValue}`;
    next = next ? `${next} ${token}` : token;
  }

  return next;
};

// The sheet's tabs, and which chip fields each one owns — that's what
// drives each tab's count badge and what its Reset clears. Calendars also
// owns the calendar selection, which is separate state, not a chip (see
// FilterPanel). `id`
// is tracked as the active tab directly (rather than the translated label
// text), so switching language mid-session can't desync it.
export const FILTER_TABS = [
  { id: "when", labelKey: "filterTabWhen", fields: ["when", "time", "duration", "conflicts"] },
  {
    id: "type",
    labelKey: "filterTabType",
    fields: ["platform", "location", "has", "recurring", "status", "description", "filetype"],
  },
  {
    id: "people",
    labelKey: "filterTabPeople",
    fields: ["organizer", "attendee", "attendees", "from", "size", "rsvp", "external", "awaiting"],
  },
  { id: "calendars", labelKey: "filterTabCalendars", fields: ["cancelled", "declined"] },
];

// The sheet's field look — the With and Organizer inputs, the custom range's
// date chips and its Apply button — so they line up as one family.
// SHEET_FIELD_SHAPE alone is for a field that swaps in its own colors (an
// open date chip takes the accent).
export const SHEET_FIELD_SHAPE = "h-8 rounded-lg border text-[11px]";
export const SHEET_FIELD = `${SHEET_FIELD_SHAPE} border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700`;
