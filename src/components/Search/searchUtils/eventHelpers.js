import dayjs from "dayjs";

const MAX_SUGGESTIONS = 6;

// All-day events carry `start.date` instead of `start.dateTime`.
export const getEventStart = (event) =>
  event.start?.dateTime || event.start?.date;

export const getEventEnd = (event) =>
  event.end?.dateTime || event.end?.date || getEventStart(event);

// Whether a matched event has already ended — used to fade finished events
// out in the results list instead of hiding them outright.
export const isSearchResultPast = (event, now = dayjs()) =>
  dayjs(getEventEnd(event)).valueOf() <= dayjs(now).valueOf();

export const stripHtml = (html = "") => html.replace(/<[^>]*>/g, " ");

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
