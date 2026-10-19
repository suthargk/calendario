import { applyMiddleware, combineReducers, createStore } from "redux";
import { describe, expect, it } from "vitest";

import { ADD_EVENTS, UPDATE_EVENT } from "./actions";
import { localEventChangeMiddleware, onLocalEventChange } from "./localEventChanges";
import eventsReducer from "./reducers/events";

describe("localEventChangeMiddleware", () => {
  const setup = () => {
    const store = createStore(
      combineReducers({ events: eventsReducer }),
      applyMiddleware(localEventChangeMiddleware),
    );
    const changes = [];
    const stop = onLocalEventChange((change) => changes.push(change));
    return { store, changes, stop };
  };
  const event = { id: "a", provider: "google", accountId: "default", calendarId: "primary", status: "confirmed" };

  it("reports an UPDATE_EVENT with the event as the store now holds it", () => {
    const { store, changes, stop } = setup();
    store.dispatch({ type: ADD_EVENTS, payload: { items: [event] } });
    expect(changes).toEqual([]); // a fetch's commit isn't a local edit

    store.dispatch({ type: UPDATE_EVENT, payload: { ...event, summary: "Renamed" } });
    expect(changes).toHaveLength(1);
    expect(changes[0].updated).toMatchObject({ id: "a", summary: "Renamed" });
    // Carries the client-side color the reducer kept.
    expect(changes[0].updated.color).toBe(store.getState().events.confirmedEventList[0].color);
    stop();
  });

  it("reports events taken out by removeEventsFromStore", () => {
    const { store, changes, stop } = setup();
    store.dispatch({ type: ADD_EVENTS, payload: { items: [] }, meta: { removedEvents: [event] } });
    expect(changes).toEqual([{ removed: [event] }]);
    stop();
  });
});
