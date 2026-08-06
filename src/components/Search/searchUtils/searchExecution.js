import dayjs from "dayjs";

import store from "../../../store/reducers";
import { getColorOnEventCard } from "../../../store/reducers/utils";
import {
  fetchEventsInRange,
  searchEventItems,
  searchEventOccurrenceItems,
} from "../../../store/services";
import {
  eventMatchesQuery,
  getEventEnd,
  getEventStart,
  hydrateCancelledEvents,
} from "./eventHelpers";
import { findConflictingEventKeys, getSmartFilter, resolveWhenChipRange } from "./filterFields";
import { buildChipPredicate, parseSearchQuery, wantsCancelledEvents } from "./queryParser";

// Colors already assigned to events currently loaded in the main calendar
// view — passed into getColorOnEventCard so a search result for an event
// already on screen keeps the same color instead of getColorOnEventCard
// re-rolling a fresh random one, which would make it flicker to a different
// color than its own card in the main list.
const getExistingColoredItems = () => {
  const { confirmedEventList, cancelledEventList } = store.getState().events;
  return [...confirmedEventList, ...cancelledEventList];
};

// The calendars a search is about to run against — computed up front (before
// any request resolves) so the progress UI can render every row immediately
// in a "searching" state, then fill in as searchProviderEvents' onCalendarProgress
// callback reports each one done. Mirrors the same enabled-ids-with-fallback
// logic services/index.js's getEnabledCalendarIds and services/outlook.js's
// getEnabledOutlookCalendarIds use server-side, so the rows shown here match
// the calendars actually queried.
export const buildSearchSources = ({
  isGoogleSignedIn,
  googleCalendarList,
  googleEnabledIds,
  isOutlookSignedIn,
  outlookCalendarList,
  outlookEnabledIds,
  isZoomSignedIn,
}) => {
  const sources = [];

  if (isGoogleSignedIn) {
    (googleEnabledIds.length ? googleEnabledIds : ["primary"]).forEach((calendarId) => {
      sources.push({
        key: `google-${calendarId}`,
        provider: "google",
        calendarId,
        calendar:
          googleCalendarList.find((cal) => cal.id === calendarId) ||
          googleCalendarList.find((cal) => cal.primary) ||
          null,
        status: "pending",
        count: 0,
      });
    });
  }

  if (isOutlookSignedIn) {
    (outlookEnabledIds.length ? outlookEnabledIds : [null]).forEach((calendarId) => {
      sources.push({
        key: `outlook-${calendarId ?? "default"}`,
        provider: "outlook",
        calendarId,
        calendar:
          outlookCalendarList.find((cal) => cal.id === calendarId) ||
          outlookCalendarList.find((cal) => cal.primary) ||
          null,
        status: "pending",
        count: 0,
      });
    });
  }

  // Zoom has no calendar list of its own (see fetchZoomEventsForRange /
  // searchZoomEvents in store/services/zoom.js) — every meeting belongs
  // directly to the signed-in user, reported under the single synthetic
  // "zoom" calendarId those always use, so there's exactly one source row
  // rather than one per calendar.
  if (isZoomSignedIn) {
    sources.push({
      key: "zoom-zoom",
      provider: "zoom",
      calendarId: "zoom",
      calendar: null,
      status: "pending",
      count: 0,
    });
  }

  return sources;
};

// The same key scheme buildSearchSources uses, applied to a single
// onCalendarProgress event — lets the search UI find which source row a
// progress update belongs to.
export const searchSourceKey = (provider, calendarId) => {
  if (provider === "outlook") return `outlook-${calendarId ?? "default"}`;
  if (provider === "zoom") return "zoom-zoom";
  return `google-${calendarId}`;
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

// Store events win over search-index copies of the same event: they carry the
// colors already shown on the main view's cards.
export const mergeEventLists = (storeEvents, indexEvents) => {
  const seen = new Set();
  const keyOf = (event) => `${event.id}-${event.calendarId || "primary"}`;

  return [...storeEvents, ...indexEvents].filter((event) => {
    const key = keyOf(event);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const searchEvents = (events, query) => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const { chips, text } = parseSearchQuery(query);
  // Cancelled events are excluded by default here — same as the main
  // calendar view never showing them, and same as searchProviderEvents'
  // own final filter for the server-matched (non-chip) path below — unless
  // the query explicitly opted in via `status:cancelled`, the one case with
  // any reason to check for them at all.
  // Hydrated here too (not just in searchProviderEvents) because this path
  // also receives store events from the main view, which arrive un-hydrated.
  const candidates = wantsCancelledEvents(chips)
    ? hydrateCancelledEvents(events)
    : events.filter((event) => event.status !== "cancelled");

  // `conflicts:true` narrows the candidate array itself (see
  // findConflictingEventKeys above) before the per-event chipPredicate
  // below ever runs — conflict membership is computed against whatever
  // array this specific call received, so it won't catch a conflict split
  // across a local store match and a remote-only one (searchResults in
  // index.jsx calls this separately for each); a known, documented scope
  // limit rather than a full rewrite of that dual-source pipeline.
  const wantsConflictsOnly = chips.some(
    (chip) => chip.field === "conflicts" && chip.value.toLowerCase() === "true"
  );
  const conflictCandidates = wantsConflictsOnly
    ? (() => {
        const conflictingKeys = findConflictingEventKeys(candidates);
        return candidates.filter((event) =>
          conflictingKeys.has(`${event.id}-${event.calendarId || "primary"}`)
        );
      })()
    : candidates;

  const chipPredicate = buildChipPredicate(chips);

  // Chip operators short-circuit the whole-string smart filters below: a
  // query with chips is never itself a bare "today"/"meeting" phrase (those
  // only fire on an exact, chip-free match), so it ANDs the chip predicate
  // with a plain substring match on whatever free text is left over, if any.
  if (chipPredicate) {
    const remainingText = text.toLowerCase();
    return conflictCandidates.filter(
      (event) =>
        chipPredicate(event) &&
        (!remainingText || eventMatchesQuery(event, remainingText))
    );
  }

  const smartFilter = getSmartFilter(normalizedQuery);
  if (smartFilter?.kind === "dateRange") {
    return conflictCandidates.filter((event) => {
      const start = dayjs(getEventStart(event));
      const end = dayjs(getEventEnd(event));
      return (
        start.valueOf() <= smartFilter.to.valueOf() &&
        end.valueOf() >= smartFilter.from.valueOf()
      );
    });
  }
  if (smartFilter?.kind === "property") {
    return conflictCandidates.filter(
      (event) => smartFilter.test(event) || eventMatchesQuery(event, normalizedQuery)
    );
  }

  return conflictCandidates.filter((event) => eventMatchesQuery(event, normalizedQuery));
};
