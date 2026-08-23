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

// The five groupings the panel's content is split into — replaces the old
// single long-scrolling list of sections with a tab per topic so the panel
// stays a fixed, compact height. `id` is tracked as the active tab directly
// (rather than the translated label text), so switching language
// mid-session can't desync it.
export const FILTER_TABS = [
  { id: "time", labelKey: "filterTabTime" },
  { id: "meeting", labelKey: "filterTabMeeting" },
  { id: "people", labelKey: "filterTabPeople" },
  { id: "status", labelKey: "filterTabStatus" },
  { id: "more", labelKey: "filterTabMore" },
];

// A 6th tab, only shown once there's enough active filters (see
// REVIEW_TAB_THRESHOLD below) that reviewing them one-by-one across the
// other five tabs would be tedious — a flat summary list is faster to scan
// than re-visiting every tab, and each row jumps straight back to the tab
// that owns it.
export const REVIEW_TAB = { id: "review", labelKey: "filterTabReview" };
export const REVIEW_TAB_THRESHOLD = 3;
// How many rows show before the list collapses behind "+N more filters" —
// matches the reference design's example (4 chips + 1 more visible, rest
// hidden).
export const REVIEW_VISIBLE_ROW_COUNT = 5;

export const findOptionLabel = (options, id, t) => {
  const match = options.find((option) => option.id === id);
  return match ? t(match.labelKey) : id;
};
