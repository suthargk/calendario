import { ADD_EVENTS, ADD_HOLIDAYS, UPDATE_EVENT } from "../actions";
import { dropCrossAccountDuplicates } from "../../utils/crossAccountDuplicates";
import { getColorOnEventCard, pickColor } from "./utils";
const INITIAL_EVENTS = {
  confirmedEventList: [],
  cancelledEventList: [],
  publicHolidays: [],
};

const applyAddHolidays = (state, action) => {
  const data = action.payload;

  const holidayEventsWithColor = getColorOnEventCard(data, state.publicHolidays);
  return { ...state, publicHolidays: holidayEventsWithColor };
};

const mergeEventVisuals = (existingEvent, updatedEvent) => {
  const existingAttendeesByEmail = new Map(
    (existingEvent?.attendees || [])
      .filter((a) => a?.email)
      .map((a) => [a.email, a])
  );

  // The server's response to an RSVP (or any UPDATE_EVENT payload) never
  // carries a `.color` — it's a client-only visual assigned when the event
  // was first loaded. Reuse the previously assigned color when we have one
  // cached; otherwise this event/attendee is being colored for the first
  // time (e.g. it was never in the loaded range, only ever seen via
  // Search), so pick one now rather than leaving it undefined.
  const mergedAttendees = (updatedEvent.attendees || []).map((attendee) => {
    const existingAttendee = attendee?.email
      ? existingAttendeesByEmail.get(attendee.email)
      : null;
    return { ...attendee, color: existingAttendee?.color || pickColor() };
  });

  return {
    ...existingEvent,
    ...updatedEvent,
    color: existingEvent?.color || pickColor(),
    attendees: mergedAttendees,
  };
};

const isSameEvent = (a, b) =>
  a.id === b.id &&
  (a.calendarId || "primary") === (b.calendarId || "primary") &&
  (a.accountId || "default") === (b.accountId || "default");

const applyUpdateEvent = (state, action) => {
  const updatedEvent = action.payload;
  const confirmed = state.confirmedEventList;
  const cancelled = state.cancelledEventList;

  const existingEvent =
    confirmed.find((e) => isSameEvent(e, updatedEvent)) ||
    cancelled.find((e) => isSameEvent(e, updatedEvent));

  const mergedEvent = mergeEventVisuals(existingEvent, updatedEvent);

  const withoutEvent = (list) => list.filter((e) => !isSameEvent(e, updatedEvent));

  if (mergedEvent.status === "cancelled") {
    return {
      ...state,
      confirmedEventList: withoutEvent(confirmed),
      cancelledEventList: [mergedEvent, ...withoutEvent(cancelled)],
    };
  }

  // Default to confirmed list for any non-cancelled status.
  return {
    ...state,
    confirmedEventList: [mergedEvent, ...withoutEvent(confirmed)],
    cancelledEventList: withoutEvent(cancelled),
  };
};

const eventsReducer = (state = INITIAL_EVENTS, action) => {
  switch (action.type) {
    case ADD_EVENTS: {
      const events = {
        ...action.payload,
        items: dropCrossAccountDuplicates(action.payload.items || []),
      };
      const existingItems = [...state.confirmedEventList, ...state.cancelledEventList];
      const eventsWithColor = getColorOnEventCard(events, existingItems);

      // Matches the single-event update logic just above (mergeSingleEvent):
      // "cancelled" is the one status that actually means something special;
      // everything else (Google's "confirmed"/"tentative", Zoom's blank
      // status, ...) belongs in the normal list. Requiring the exact string
      // "confirmed" here excluded anything that wasn't literally that —
      // Google's own "tentative" events, and every Zoom event once its
      // status stopped being hardcoded to "confirmed".
      const confirmedEventList = eventsWithColor.filter(
        (event) => event.status !== "cancelled"
      );

      const cancelledEventList = eventsWithColor.filter(
        (event) => event.status === "cancelled"
      );

      return { ...state, confirmedEventList, cancelledEventList };
    }

    case ADD_HOLIDAYS: {
      return applyAddHolidays(state, action);
    }

    case UPDATE_EVENT: {
      return applyUpdateEvent(state, action);
    }

    default:
      return state;
  }
};

export default eventsReducer;
