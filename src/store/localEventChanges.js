import { ADD_EVENTS, UPDATE_EVENT } from "./actions";

// Edits the app makes to the event list on its own — before (or instead of)
// a refetch: UPDATE_EVENT (RSVP, reschedule, move, placeholders) and
// removeEventsFromStore's ADD_EVENTS, which marks what it took out in
// `meta.removedEvents`. Listeners (the month cache) get
// `{ updated, removed }` once the store already reflects the change, with
// `updated` as the store now holds it (colors and all).
const listeners = new Set();

export const onLocalEventChange = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const isSameEvent = (a, b) =>
  a.id === b.id &&
  (a.calendarId || "primary") === (b.calendarId || "primary") &&
  (a.accountId || "default") === (b.accountId || "default");

export const localEventChangeMiddleware = (storeApi) => (next) => (action) => {
  const result = next(action);
  if (!listeners.size) return result;

  if (action.type === UPDATE_EVENT && action.payload) {
    const { confirmedEventList, cancelledEventList } = storeApi.getState().events;
    const updated =
      [...confirmedEventList, ...cancelledEventList].find((event) =>
        isSameEvent(event, action.payload),
      ) || action.payload;
    listeners.forEach((listener) => listener({ updated }));
  } else if (action.type === ADD_EVENTS && action.meta?.removedEvents) {
    listeners.forEach((listener) => listener({ removed: action.meta.removedEvents }));
  }
  return result;
};
