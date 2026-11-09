import { useMemo } from "react";

import { setSingleChip } from "../filterPanel/filterPanelConstants";
import { parseSearchQuery } from "../searchUtils";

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
  "cancelled",
  "declined",
];

// Splits a full query ("when:today standup") into the filter tokens and the
// plain text — the search box only ever shows the text, while the filter
// tokens live in their own state, set by the Filters panel and the date
// tabs. Used to seed the page from an opening query, a recent search, or an
// undo snapshot, all of which can carry both.
export const splitSearchQuery = (raw) => {
  const { chips, text } = parseSearchQuery(raw || "");
  return { filters: chips.map((chip) => chip.raw).join(" "), text };
};

export const joinSearchQuery = (filters, text) =>
  [filters.trim(), text.trim()].filter(Boolean).join(" ");

// The page's filters, kept apart from the typed text: what the panel and the
// tabs read and write, plus the Filters badge count. `trimmedQuery` (filters
// and text together) is what goes on the undo stack, so undoing a filter
// removal restores the whole search as it was.
export default function useSearchFilters({
  filterQuery,
  setFilterQuery,
  selectedCalendarKeys,
  trimmedQuery,
  pushUndoSnapshot,
}) {
  const filterChips = useMemo(
    () => parseSearchQuery(filterQuery).chips,
    [filterQuery],
  );

  // Badge count for the Filters button: every filter the panel can set, plus
  // the calendar-source selection when it's been narrowed from "all".
  const activeFilterCount =
    filterChips.filter((chip) => FILTERABLE_CHIP_FIELDS.includes(chip.field))
      .length + (selectedCalendarKeys !== null ? 1 : 0);

  // The panel's and tabs' onQueryChange. Only a removal feeds the undo stack
  // — snapshotting every pick would let "undo" revert a filter the user just
  // deliberately added, not the removal they're trying to recover from.
  const handleFilterQueryChange = (nextFilterQuery) => {
    if (nextFilterQuery.trim().length < filterQuery.trim().length) {
      pushUndoSnapshot(trimmedQuery);
    }
    setFilterQuery(nextFilterQuery);
  };

  // Sets the date filter outright (e.g. the empty state's "Show past 30
  // days"), replacing any other date — the same chip the date tabs write.
  const setWhenFilter = (value) => {
    handleFilterQueryChange(
      setSingleChip(
        filterQuery,
        "when",
        value,
        filterChips.filter((chip) => chip.field === "when"),
      ),
    );
  };

  return { filterChips, activeFilterCount, handleFilterQueryChange, setWhenFilter };
}
