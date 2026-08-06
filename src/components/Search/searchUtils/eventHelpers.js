import dayjs from "dayjs";

const MAX_SUGGESTIONS = 6;

// All-day events carry `start.date` instead of `start.dateTime`. A cancelled
// occurrence of a recurring series has no `start` at all — Google returns it
// as a skeleton with only `originalStartTime` (+ recurringEventId/status), so
// that's the fallback; without it a cancelled row would read as dayjs(undefined)
// = "now" everywhere (sorting, when: matching, the rendered date).
export const getEventStart = (event) =>
  event.start?.dateTime ||
  event.start?.date ||
  event.originalStartTime?.dateTime ||
  event.originalStartTime?.date;

export const getEventEnd = (event) =>
  event.end?.dateTime || event.end?.date || getEventStart(event);

// Whether a matched event has already ended — used to fade finished events
// out in the results list instead of hiding them outright.
export const isSearchResultPast = (event, now = dayjs()) =>
  dayjs(getEventEnd(event)).valueOf() <= dayjs(now).valueOf();

export const stripHtml = (html = "") => html.replace(/<[^>]*>/g, " ");

// A cancelled occurrence is a skeleton (see getEventStart above): no
// summary, no start/end — just originalStartTime, recurringEventId and
// status. Downstream consumers (CalendarEventCard reads `start.dateTime`
// unguarded, for one) assume a full event, so make the skeleton whole here:
//  - `start`/`end` are rebuilt from originalStartTime, borrowing the
//    series' duration from a sibling occurrence when one is in the same
//    result set (the fetch that expanded this occurrence expanded the
//    siblings too);
//  - `summary` is recovered from that same sibling;
//  - a cancelled event left with neither a title nor a date after all that
//    (e.g. a deleted single event, which Google also returns as a bare
//    id+status stub) is dropped — an unidentifiable, undatable row helps
//    no one and can't render meaningfully.
// Events that need nothing stay by reference.
export const hydrateCancelledEvents = (events) => {
  const needsHydration = (event) =>
    event.status === "cancelled" && (!event.summary || !event.start);
  if (!events.some(needsHydration)) return events;

  const siblingBySeries = new Map();
  for (const event of events) {
    // An expanded occurrence points at its series via recurringEventId; an
    // unexpanded series master *is* the series, keyed by its own id.
    const seriesId =
      event.recurringEventId || (event.recurrence ? event.id : null);
    if (seriesId && event.summary && !siblingBySeries.has(seriesId)) {
      siblingBySeries.set(seriesId, event);
    }
  }

  return events
    .map((event) => {
      if (!needsHydration(event)) return event;

      const sibling = event.recurringEventId
        ? siblingBySeries.get(event.recurringEventId)
        : null;
      const hydrated = { ...event };

      if (!hydrated.summary && sibling) {
        hydrated.summary = sibling.summary;
      }

      if (!hydrated.start) {
        const timedStart = event.originalStartTime?.dateTime;
        const allDayStart = event.originalStartTime?.date;
        if (timedStart) {
          const siblingDurationMs =
            sibling?.start?.dateTime && sibling?.end?.dateTime
              ? dayjs(sibling.end.dateTime).diff(sibling.start.dateTime)
              : 0;
          hydrated.start = { dateTime: timedStart };
          hydrated.end = {
            dateTime: dayjs(timedStart).add(siblingDurationMs, "ms").format(),
          };
        } else if (allDayStart) {
          hydrated.start = { date: allDayStart };
          hydrated.end = { date: allDayStart };
        }
      }

      return hydrated;
    })
    .filter(
      (event) =>
        event.status !== "cancelled" || event.summary || getEventStart(event)
    );
};

export const eventMatchesQuery = (event, query) => {
  const haystacks = [
    event.summary,
    event.location,
    stripHtml(event.description || ""),
    ...(event.attendees || []).flatMap((attendee) => [
      attendee?.displayName,
      attendee?.email,
    ]),
  ];

  return haystacks.some(
    (text) => typeof text === "string" && text.toLowerCase().includes(query)
  );
};

// Plain chronological order by start date/time. Sorts via getEventStart so
// all-day events (which carry `start.date` instead of `start.dateTime`)
// order correctly alongside timed ones.
export const sortSearchResults = (events) => {
  return [...events].sort(
    (a, b) => dayjs(getEventStart(a)).valueOf() - dayjs(getEventStart(b)).valueOf()
  );
};

export const getUpcomingEvents = (events, limit = 5) => {
  const now = Date.now();

  // "Not ended yet" rather than "not started yet", so ongoing events stay
  // visible in the upcoming section.
  return [...events]
    .filter((event) => dayjs(getEventEnd(event)).valueOf() >= now)
    .sort(
      (a, b) =>
        dayjs(getEventStart(a)).valueOf() - dayjs(getEventStart(b)).valueOf()
    )
    .slice(0, limit);
};

// Each suggestion carries its source event's provider along with the title
// so the browse page can show the matching Google Meet/Outlook icon on its chip.
export const getSearchSuggestions = (events) => {
  const orderedByRelevance = getUpcomingEvents(events, events.length).concat(
    events
  );

  const suggestions = [];
  const seen = new Set();
  for (const event of orderedByRelevance) {
    const title = event.summary?.trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    suggestions.push({ title, provider: event.provider });
    if (suggestions.length >= MAX_SUGGESTIONS) break;
  }

  return suggestions;
};
