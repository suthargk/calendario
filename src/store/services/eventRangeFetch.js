import axios from 'axios';

import store from '../reducers';
import { fetchGoogleEventItems } from './googleEventFetch';
import { GOOGLE_SEARCH_EVENT_TYPES } from './googleEventSearch';
import { fetchOutlookEventsForRange } from './outlook';
import { fetchZoomEventsForRange } from './zoom';

// Every event (both providers) inside an explicit range, expanded to
// concrete occurrences — used by date-scoped smart search terms ("today",
// "next week", ...), where the range itself is the filter and a server-side
// text query wouldn't apply. Returns WITHOUT touching the store, same
// contract as searchEventItems.
export const fetchEventsInRange = async ({ timeMin, timeMax, onCalendarProgress, calendarIds, signal }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;

  const shouldSearchGoogle = isGoogleSignedIn && (!calendarIds || calendarIds.google?.length > 0);
  const shouldSearchOutlook = isOutlookSignedIn && (!calendarIds || calendarIds.outlook?.length > 0);
  const shouldSearchZoom = isZoomSignedIn && (!calendarIds || calendarIds.zoom?.length > 0);

  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldSearchGoogle
      ? fetchGoogleEventItems({
          timeMin,
          timeMax,
          eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
          calendarIds: calendarIds?.google,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchOutlook
      ? fetchOutlookEventsForRange({
          timeMin,
          timeMax,
          calendarIds: calendarIds?.outlook,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchZoom
      ? fetchZoomEventsForRange({ timeMin, timeMax, onCalendarProgress, signal })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected" && !axios.isCancel(googleResult.reason)) {
    console.log("Unable to fetch Google events for range search:", googleResult.reason);
  }
  if (outlookResult.status === "rejected" && !axios.isCancel(outlookResult.reason)) {
    console.log("Unable to fetch Outlook events for range search:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected" && !axios.isCancel(zoomResult.reason)) {
    console.log("Unable to fetch Zoom meetings for range search:", zoomResult.reason);
  }
  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }

  return [
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ];
};
