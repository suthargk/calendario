import { ADD_EVENTS, ADD_HOLIDAYS, UPDATE_EVENT } from "../actions";
import { getColorOnEventCard } from "./utils";
const INITIAL_EVENTS = {
  confirmedEventList: [],
  cancelledEventList: [],
  publicHolidays: [],
};

const applyAddHolidays = (state, action) => {
  const data = action.payload;

  const holidayEventsWithColor = getColorOnEventCard(data);
  return { ...state, publicHolidays: holidayEventsWithColor };
};

const mergeEventVisuals = (existingEvent, updatedEvent) => {
  if (!existingEvent) return updatedEvent;

  const existingAttendeesByEmail = new Map(
    (existingEvent.attendees || [])
      .filter((a) => a?.email)
      .map((a) => [a.email, a])
  );

  const mergedAttendees = (updatedEvent.attendees || []).map((attendee) => {
    const existingAttendee = attendee?.email
      ? existingAttendeesByEmail.get(attendee.email)
      : null;
    return existingAttendee?.color
      ? { ...attendee, color: existingAttendee.color }
      : attendee;
  });

  return {
    ...existingEvent,
    ...updatedEvent,
    color: existingEvent.color,
    attendees: mergedAttendees,
  };
};

const isSameEvent = (a, b) =>
  a.id === b.id && (a.calendarId || "primary") === (b.calendarId || "primary");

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
      const events = action.payload;
      const eventsWithColor = getColorOnEventCard(events);

      const confirmedEventList = eventsWithColor.filter(
        (event) => event.status === "confirmed"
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
