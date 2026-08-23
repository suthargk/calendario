import { useMemo } from "react";

import {
  getConfirmedChips,
  getUnconfirmedQueryText,
  parseSearchQuery,
  removeQueryToken,
  tokenizeQueryForHighlight,
} from "../searchUtils";

const FILTERABLE_CHIP_FIELDS = [
  "when",
  "has",
  "attendee",
  "attendees",
  "from",
  "time",
  "duration",
  "rsvp",
  "status",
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

// Derives every "field:value" chip out of the raw query string and the
// pieces the search bar renders off of that: which chips are confirmed
// enough to show as pills, what's left over for the trailing <input>, and
// the syntax-highlight segments for that leftover text. Also owns the two
// ways the query gets edited directly (removing a chip, or FilterPanel
// picking/clearing one) — both funnel undo snapshots through the same
// `pushUndoSnapshot` the rest of the page's editing paths use.
export default function useQueryChips(
  query,
  setQuery,
  selectedCalendarKeys,
  inputRef,
  pushUndoSnapshot,
) {
  // Every operator chip (attendee:/from:/has:/...) recognized in the
  // current query, blanket rule — any "field:value" counts the instant a
  // value character follows the colon. Used for the things that don't need
  // to wait for the user to finish typing a *valid* value: the Filters
  // badge count, the predicate the search itself runs (via searchEvents),
  // and typo detection (a typo is still "a complete token", just an
  // unrecognized one). Recomputed straight from `query` so all three stay
  // in sync with it, without waiting on the debounced remote search.
  const queryChips = useMemo(() => parseSearchQuery(query).chips, [query]);

  // The stricter subset of queryChips that should actually render as an
  // inline pill inside the search bar right now — see getConfirmedChips's
  // own comment for why this has to be pickier than "parses as a chip"
  // (converting "duration:u" into a pill after one keystroke would be
  // exactly the "UI interrupting the user's keyboard workflow" this is
  // meant to avoid).
  const confirmedChips = useMemo(() => getConfirmedChips(query), [query]);

  // Whatever's left of the query once every confirmed chip's own text is
  // pulled out — this, not the raw `query`, is what the search bar's actual
  // <input> displays and edits; confirmed chips render as separate pill
  // elements before it.
  const leftoverText = useMemo(
    () => getUnconfirmedQueryText(query, confirmedChips),
    [query, confirmedChips],
  );

  // Rebuilds the full query string from the current confirmed chips plus a
  // new leftover-text value — the inverse of the split above, and the only
  // path that's allowed to call setQuery for an edit that originates in the
  // trailing <input> (typing, autocomplete picks, chip-boundary Backspace).
  // Chips already in the query re-parse identically on the next render (see
  // getConfirmedChips), so this round-trips safely.
  const commitLeftoverText = (newLeftoverText) => {
    const prefix = confirmedChips.map((chip) => chip.raw).join(" ");
    setQuery(prefix ? `${prefix} ${newLeftoverText}` : newLeftoverText);
  };

  // Segments for coloring operator syntax inline, directly inside the
  // trailing <input> — an in-progress "field:" prefix, or a completed-but-
  // unrecognized token (a typo, still showing the did-you-mean banner)
  // both stay as plain leftover text rather than a pill, so this still has
  // something to color even though confirmed tokens never reach it.
  // Recomputed off leftoverText (not the full query) since that's what the
  // input itself now renders.
  const highlightSegments = useMemo(() => {
    const { chips } = parseSearchQuery(leftoverText);
    return chips.length ? tokenizeQueryForHighlight(leftoverText) : null;
  }, [leftoverText]);

  // Badge count for the Filters toggle button: every operator chip
  // FilterPanel itself can produce, plus the calendar-source selection when
  // it's been narrowed from "all".
  const activeFilterCount =
    queryChips.filter((chip) => FILTERABLE_CHIP_FIELDS.includes(chip.field))
      .length + (selectedCalendarKeys !== null ? 1 : 0);

  const handleRemoveQueryChip = (chip) => {
    pushUndoSnapshot(query);
    setQuery((prev) => removeQueryToken(prev, chip.raw));
    inputRef.current?.focus();
  };

  // FilterPanel's onQueryChange covers both directions — picking a value
  // adds/replaces a chip, turning one off (or Clear all/Reset) removes one.
  // Only the latter should feed the undo stack (comparing lengths is enough
  // to tell them apart, same as the length check inside useUndoHistory) —
  // snapshotting on every single filter pick would let "undo" revert a
  // filter the user just deliberately added, not the removal they're
  // actually trying to recover from.
  const handleFilterPanelQueryChange = (nextQuery) => {
    if (nextQuery.trim().length < query.trim().length) {
      pushUndoSnapshot(query);
    }
    setQuery(nextQuery);
  };

  return {
    queryChips,
    confirmedChips,
    leftoverText,
    commitLeftoverText,
    highlightSegments,
    activeFilterCount,
    handleRemoveQueryChip,
    handleFilterPanelQueryChange,
  };
}
