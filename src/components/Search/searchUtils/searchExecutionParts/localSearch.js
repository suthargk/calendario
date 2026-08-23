import dayjs from "dayjs";

import { eventMatchesQuery, getEventEnd, getEventStart, hydrateCancelledEvents } from "../eventHelpers";
import { findConflictingEventKeys, getSmartFilter } from "../filterFields";
import { buildChipPredicate, parseSearchQuery, wantsCancelledEvents } from "../queryParser";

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
