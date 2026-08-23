import axios from 'axios';
import dayjs from 'dayjs';

import store from '../reducers';
import { fetchGoogleEventItems } from './googleEventFetch';
import { dedupeSearchResults, GOOGLE_SEARCH_EVENT_TYPES, SEARCH_OCCURRENCE_WINDOW_MONTHS, searchGoogleEvents } from './googleEventSearch';
import { searchOutlookEventOccurrences, searchOutlookEvents } from './outlook';
import { searchZoomEvents } from './zoom';

// Occurrence-expanding search only, over an explicit window — used by the
// search UI's "show more months" to extend a recurring match beyond the
// initial window without refetching the unbounded masters half.
export const searchEventOccurrenceItems = async ({ query, timeMin, timeMax }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;

  const [googleResult, outlookResult] = await Promise.allSettled([
    isGoogleSignedIn
      ? fetchGoogleEventItems({
          q: query,
          timeMin,
          timeMax,
          maxResults: 1000,
          eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
        })
      : Promise.resolve([]),
    isOutlookSignedIn
      ? searchOutlookEventOccurrences({ searchText: query, timeMin, timeMax })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected") {
    console.log("Google occurrence search failed:", googleResult.reason);
  }
  if (outlookResult.status === "rejected") {
    console.log("Outlook occurrence search failed:", outlookResult.reason);
  }
  if (googleResult.status === "rejected" && outlookResult.status === "rejected") {
    throw googleResult.reason;
  }

  return [
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
  ];
};

// Server-side event search across the whole calendar for both providers.
// Each provider fires two requests: an unbounded one for one-off events and
// recurring series masters, and a bounded occurrence-expanding one (next 6
// months) so recurring matches show up as their next concrete occurrence.
export const searchEventItems = async ({ query, onCalendarProgress, calendarIds, signal }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;

  // calendarIds, when passed (e.g. a "retry failed calendars" rerun), scopes
  // each provider to just its listed ids instead of every enabled calendar —
  // an explicit empty list for a provider means "nothing of this provider
  // needs retrying", skipping it entirely rather than refetching calendars
  // that already succeeded.
  const shouldSearchGoogle = isGoogleSignedIn && (!calendarIds || calendarIds.google?.length > 0);
  const shouldSearchOutlook = isOutlookSignedIn && (!calendarIds || calendarIds.outlook?.length > 0);
  const shouldSearchZoom = isZoomSignedIn && (!calendarIds || calendarIds.zoom?.length > 0);

  // Expansion window for recurring occurrences only — full-calendar coverage
  // comes from the unbounded requests.
  const occurrenceTimeMin = dayjs().startOf("day").utc().format();
  const occurrenceTimeMax = dayjs()
    .add(SEARCH_OCCURRENCE_WINDOW_MONTHS, "month")
    .endOf("day")
    .utc()
    .format();

  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldSearchGoogle
      ? searchGoogleEvents({
          query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          calendarIds: calendarIds?.google,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchOutlook
      ? searchOutlookEvents({
          searchText: query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          calendarIds: calendarIds?.outlook,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchZoom
      ? searchZoomEvents({
          query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected" && !axios.isCancel(googleResult.reason)) {
    console.log("Unable to fetch Google events for search:", googleResult.reason);
  }
  if (outlookResult.status === "rejected" && !axios.isCancel(outlookResult.reason)) {
    console.log("Unable to fetch Outlook events for search:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected" && !axios.isCancel(zoomResult.reason)) {
    console.log("Unable to fetch Zoom meetings for search:", zoomResult.reason);
  }

  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }

  return dedupeSearchResults([
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ]);
};
