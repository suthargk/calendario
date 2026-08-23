import store from "../../../../store/reducers";
import { getColorOnEventCard } from "../../../../store/reducers/utils";
import {
  fetchEventsInRange,
  searchEventItems,
  searchEventOccurrenceItems,
} from "../../../../store/services";
import { hydrateCancelledEvents } from "../eventHelpers";
import { getSmartFilter, resolveWhenChipRange } from "../filterFields";
import { parseSearchQuery, wantsCancelledEvents } from "../queryParser";

// Colors already assigned to events currently loaded in the main calendar
// view — passed into getColorOnEventCard so a search result for an event
// already on screen keeps the same color instead of getColorOnEventCard
// re-rolling a fresh random one, which would make it flicker to a different
// color than its own card in the main list.
const getExistingColoredItems = () => {
  const { confirmedEventList, cancelledEventList } = store.getState().events;
  return [...confirmedEventList, ...cancelledEventList];
};

export const searchProviderEvents = async (
  query,
  { onCalendarProgress, calendarIds, signal } = {}
) => {
  const normalizedQuery = query.trim().toLowerCase();
  const { chips } = parseSearchQuery(query);
  const includeCancelled = wantsCancelledEvents(chips);

  // A `when:` chip (FilterPanel's date buttons, or a custom "<from>..<to>"
  // range) carries a concrete date range same as a typed "today"/"next week"
  // phrase does — it should narrow the actual fetch the same way, not fall
  // through to the broad default window below just because it's a chip.
  // Any *other* chips alongside it (attendee:/status:/...) still get
  // enforced afterward by searchEvents' local buildChipPredicate pass over
  // whatever this narrowed fetch returns.
  const whenChip = chips.find((chip) => chip.field === "when");
  const whenRange = whenChip ? resolveWhenChipRange(whenChip.value) : null;

  // Chip operators (attendee:/from:/has:) take priority over the rest of
  // getSmartFilter: a query built out of them isn't a phrase either
  // provider's own text search understands, so it skips getSmartFilter and
  // falls to the broad-fetch-then-locally-filter path below, same as a
  // property keyword does — unless a when: chip above already resolved a
  // date range to fetch instead.
  const smartFilter = whenRange
    ? { kind: "dateRange", from: whenRange[0], to: whenRange[1] }
    : chips.length
      ? null
      : getSmartFilter(normalizedQuery);

  // A date-scoped term ("today", "next week", ...) fetches just that range —
  // unioning in a literal text search for the term itself let any event whose
  // title/description happened to mention e.g. "this week" surface regardless
  // of its actual date, which was more confusing (unrelated events from years
  // ago) than the edge case it covered (an event literally named "Today").
  if (smartFilter?.kind === "dateRange") {
    const items = await fetchEventsInRange({
      timeMin: smartFilter.from.utc().format(),
      timeMax: smartFilter.to.utc().format(),
      onCalendarProgress,
      calendarIds,
      signal,
    });
    return hydrateCancelledEvents(
      getColorOnEventCard({ items }, getExistingColoredItems())
    ).filter((event) => includeCancelled || event.status !== "cancelled");
  }

  // A property term ("meeting", "attachments", ...) or a chip query can't be
  // expressed as a provider text query either, so fetch the normal broad
  // candidate set (no `q`) and let the check happen locally in searchEvents.
  const items = await searchEventItems({
    query: smartFilter || chips.length ? "" : query,
    onCalendarProgress,
    calendarIds,
    signal,
  });
  return hydrateCancelledEvents(
    getColorOnEventCard({ items }, getExistingColoredItems())
  ).filter((event) => includeCancelled || event.status !== "cancelled");
};

// "Show more months": occurrence-only search over an additional window.
// Not cached — it's an explicit user action, and each window is different.
export const fetchMoreEventOccurrences = async (query, { timeMin, timeMax }) => {
  const includeCancelled = wantsCancelledEvents(parseSearchQuery(query).chips);
  const items = await searchEventOccurrenceItems({ query, timeMin, timeMax });
  return hydrateCancelledEvents(
    getColorOnEventCard({ items }, getExistingColoredItems())
  ).filter((event) => includeCancelled || event.status !== "cancelled");
};
