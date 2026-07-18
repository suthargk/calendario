import dayjs from "dayjs";

import { getColorOnEventCard } from "../../store/reducers/utils";
import {
  fetchEventsInRange,
  searchEventItems,
  searchEventOccurrenceItems,
} from "../../store/services";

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

  return sources;
};

// The same key scheme buildSearchSources uses, applied to a single
// onCalendarProgress event — lets the search UI find which source row a
// progress update belongs to.
export const searchSourceKey = (provider, calendarId) =>
  provider === "outlook" ? `outlook-${calendarId ?? "default"}` : `google-${calendarId}`;

export const RECENT_SEARCHES_STORAGE_KEY = "recent_searches";
const MAX_RECENT_SEARCHES = 4;
const MAX_SUGGESTIONS = 6;

// "Smart" search terms: typing one of these exact phrases filters by date
// range or event property instead of matching literal text, so e.g. "next
// week" finds events happening next week rather than events whose title
// contains the words "next week". Only an exact (normalized) match trips
// this — a title like "Weekly Meeting Notes" still goes through the plain
// substring match in eventMatchesQuery.
const DATE_RANGE_KEYWORDS = {
  today: (now) => [now.startOf("day"), now.endOf("day")],
  tomorrow: (now) => [now.add(1, "day").startOf("day"), now.add(1, "day").endOf("day")],
  "this week": (now) => [now.startOf("week"), now.endOf("week")],
  "next week": (now) => [now.add(1, "week").startOf("week"), now.add(1, "week").endOf("week")],
};

const isGoogleMeetLink = (url) => typeof url === "string" && /meet\.google\.com/i.test(url);
const isTeamsLink = (url) => typeof url === "string" && /teams\.(?:microsoft|live)\.com/i.test(url);
const hasMeetingLink = (event) => isGoogleMeetLink(event.hangoutLink) || isTeamsLink(event.hangoutLink);
const isMeeting = (event) => Array.isArray(event.attendees) && event.attendees.length > 0;
// Google events carry an `attachments` array; Outlook only ever exposes a
// `hasAttachments` flag (the attachments themselves are a separate request).
const hasAttachments = (event) =>
  (Array.isArray(event.attachments) && event.attachments.length > 0) ||
  event.hasAttachments === true;

const PROPERTY_KEYWORDS = {
  meeting: isMeeting,
  meetings: isMeeting,
  "google meet": (event) => isGoogleMeetLink(event.hangoutLink),
  "teams meet": (event) => isTeamsLink(event.hangoutLink),
  "teams meeting": (event) => isTeamsLink(event.hangoutLink),
  "microsoft teams": (event) => isTeamsLink(event.hangoutLink),
  attachment: hasAttachments,
  attachments: hasAttachments,
  "with links": hasMeetingLink,
  "meeting with links": hasMeetingLink,
  "meetings with links": hasMeetingLink,
};

// Returns the smart filter for an already-normalized (trimmed, lowercased)
// query, or null if it's just plain text to substring-match as usual.
export const getSmartFilter = (normalizedQuery) => {
  const dateRangeFn = DATE_RANGE_KEYWORDS[normalizedQuery];
  if (dateRangeFn) {
    const [from, to] = dateRangeFn(dayjs());
    return { kind: "dateRange", from, to };
  }

  const propertyTest = PROPERTY_KEYWORDS[normalizedQuery];
  if (propertyTest) {
    return { kind: "property", test: propertyTest };
  }

  return null;
};

export const searchProviderEvents = async (query, { onCalendarProgress, calendarIds } = {}) => {
  const normalizedQuery = query.trim().toLowerCase();
  const smartFilter = getSmartFilter(normalizedQuery);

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
    });
    return getColorOnEventCard({ items }).filter(
      (event) => event.status !== "cancelled"
    );
  }

  // A property term ("meeting", "attachments", ...) can't be expressed as a
  // provider text query either, so fetch the normal broad candidate set
  // (no `q`) and let the property check happen locally in searchEvents.
  const items = await searchEventItems({
    query: smartFilter ? "" : query,
    onCalendarProgress,
    calendarIds,
  });
  return getColorOnEventCard({ items }).filter(
    (event) => event.status !== "cancelled"
  );
};

// "Show more months": occurrence-only search over an additional window.
// Not cached — it's an explicit user action, and each window is different.
export const fetchMoreEventOccurrences = async (query, { timeMin, timeMax }) => {
  const items = await searchEventOccurrenceItems({ query, timeMin, timeMax });
  return getColorOnEventCard({ items }).filter(
    (event) => event.status !== "cancelled"
  );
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

export const getRecentSearches = () => {
  try {
    const stored = JSON.parse(
      localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)
    );
    return Array.isArray(stored)
      ? stored.filter((item) => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

export const saveRecentSearch = (query) => {
  const trimmed = query.trim();
  if (!trimmed) return getRecentSearches();

  const updated = [
    trimmed,
    ...getRecentSearches().filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase()
    ),
  ].slice(0, MAX_RECENT_SEARCHES);

  localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const removeRecentSearch = (query) => {
  const updated = getRecentSearches().filter((item) => item !== query);
  localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const clearRecentSearches = () => {
  localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
  return [];
};

// All-day events carry `start.date` instead of `start.dateTime`.
export const getEventStart = (event) =>
  event.start?.dateTime || event.start?.date;

const getEventEnd = (event) =>
  event.end?.dateTime || event.end?.date || getEventStart(event);

// Whether a matched event has already ended — used to fade finished events
// out in the results list instead of hiding them outright.
export const isSearchResultPast = (event, now = dayjs()) =>
  dayjs(getEventEnd(event)).valueOf() <= dayjs(now).valueOf();

const stripHtml = (html = "") => html.replace(/<[^>]*>/g, " ");

const eventMatchesQuery = (event, query) => {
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

export const searchEvents = (events, query) => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const smartFilter = getSmartFilter(normalizedQuery);
  if (smartFilter?.kind === "dateRange") {
    return events.filter((event) => {
      const start = dayjs(getEventStart(event));
      const end = dayjs(getEventEnd(event));
      return (
        start.valueOf() <= smartFilter.to.valueOf() &&
        end.valueOf() >= smartFilter.from.valueOf()
      );
    });
  }
  if (smartFilter?.kind === "property") {
    return events.filter(smartFilter.test);
  }

  return events.filter((event) => eventMatchesQuery(event, normalizedQuery));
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
// so the browse page can show the matching Gmail/Outlook icon on its chip.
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
