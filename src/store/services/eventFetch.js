import { ADD_EVENTS } from '../actions';
import store from '../reducers';
import { notifyBackgroundOfEvents } from './badge';
import { fetchGoogleEventItems } from './googleEventFetch';
import { fetchOutlookEventsForRange } from './outlook';
import { fetchZoomEventsForRange } from './zoom';

const FETCHERS = {
  google: fetchGoogleEventItems,
  outlook: fetchOutlookEventsForRange,
  zoom: fetchZoomEventsForRange,
};

// One account's events in [timeMin, timeMax), from just `calendarIds` when
// given (Zoom has no calendars). Never touches the store.
export const fetchAccountEvents = ({ provider, accountId, timeMin, timeMax, calendarIds, signal }) =>
  FETCHERS[provider]({
    timeMin,
    timeMax,
    accountId,
    signal,
    ...(provider !== "zoom" && calendarIds && { calendarIds }),
  });

// Replaces the store's event list (the month on screen) with `items`.
export const commitEvents = (items) => {
  store.dispatch({
    type: ADD_EVENTS,
    payload: { items },
  });
  notifyBackgroundOfEvents(items);
};
