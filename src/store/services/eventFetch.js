import dayjs from 'dayjs';

import { ADD_EVENTS, SET_LAST_SYNCED, SET_OUTLOOK_LAST_SYNCED, SET_ZOOM_LAST_SYNCED } from '../actions';
import store from '../reducers';
import { notifyBackgroundOfEvents } from './badge';
import { fetchGoogleEventItems } from './googleEventFetch';
import { fetchOutlookEventsForRange } from './outlook';
import { fetchZoomEventsForRange } from './zoom';

export const fetchEvents = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
  // Scope the fetch to a single provider ("google" | "outlook" | "zoom").
  // Used by the per-account "Sync Now" button, which shouldn't also
  // re-fetch (or touch the last-synced timestamp of) the other connected
  // providers. Leave undefined for the normal "refresh whatever is signed
  // in" case.
  provider,
}) => {
  setIsEventSectionLoading(true);

  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;
  const shouldFetchGoogle = isGoogleSignedIn && (!provider || provider === "google");
  const shouldFetchOutlook = isOutlookSignedIn && (!provider || provider === "outlook");
  const shouldFetchZoom = isZoomSignedIn && (!provider || provider === "zoom");

  // Fetch every provider independently — one failing shouldn't blank out
  // events from the others.
  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldFetchGoogle
      ? fetchGoogleEventItems({ timeMin, timeMax })
      : Promise.resolve([]),
    shouldFetchOutlook
      ? fetchOutlookEventsForRange({ timeMin, timeMax })
      : Promise.resolve([]),
    shouldFetchZoom
      ? fetchZoomEventsForRange({ timeMin, timeMax })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected") {
    console.log("Unable to fetch Google events:", googleResult.reason);
  }
  if (outlookResult.status === "rejected") {
    console.log("Unable to fetch Outlook events:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected") {
    console.log("Unable to fetch Zoom meetings:", zoomResult.reason);
  }

  // ADD_EVENTS replaces the whole list rather than merging, so a
  // provider-scoped sync has to carry forward the other providers'
  // currently-stored events itself or they'd be wiped out.
  const preservedItems = provider
    ? [
        ...store.getState().events.confirmedEventList,
        ...store.getState().events.cancelledEventList,
      ].filter((item) => item.provider !== provider)
    : [];

  const mergedItems = [
    ...preservedItems,
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ];

  try {
    store.dispatch({
      type: ADD_EVENTS,
      payload: { items: mergedItems },
    });

    // Each provider's "last synced" only reflects that provider's own fetch
    // actually running and succeeding — a scoped sync must not touch the
    // other providers' timestamps either.
    const syncedAt = Date.now();
    if (shouldFetchGoogle && googleResult.status === "fulfilled") {
      store.dispatch({ type: SET_LAST_SYNCED, payload: syncedAt });
    }
    if (shouldFetchOutlook && outlookResult.status === "fulfilled") {
      store.dispatch({ type: SET_OUTLOOK_LAST_SYNCED, payload: syncedAt });
    }
    if (shouldFetchZoom && zoomResult.status === "fulfilled") {
      store.dispatch({ type: SET_ZOOM_LAST_SYNCED, payload: syncedAt });
    }

    notifyBackgroundOfEvents(mergedItems);
  } finally {
    // Guarantee the loading flag clears even if something in the dispatch
    // (e.g. a malformed event from either provider) throws — otherwise the
    // UI is stuck on the skeleton forever with no indication why.
    setIsEventSectionLoading(false);
  }

  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }
};
