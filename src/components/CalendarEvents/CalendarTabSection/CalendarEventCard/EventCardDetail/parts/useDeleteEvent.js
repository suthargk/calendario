import { useState } from "react";

import dayjs from "dayjs";

import {
  deleteEvent,
  deleteFollowingEvents,
  fetchGoogleEventById,
} from "../../../../../../store/services";
import { ADD_EVENTS } from "../../../../../../store/actions";
import store from "../../../../../../store/reducers";
import { fetchEventsAPI } from "../../../../../../store/services/utils";
import { getISOReplaceMilliSeconds, getNormalizeRecurrenceStatusListInString } from "../../../../../../utils";

// Takes deleted items out of the store straight away, so they disappear the
// moment the delete goes through instead of lingering until the background
// refresh lands.
export const removeEventsFromStore = (events) => {
  const { confirmedEventList, cancelledEventList } = store.getState().events;
  store.dispatch({
    type: ADD_EVENTS,
    payload: {
      items: [...confirmedEventList, ...cancelledEventList].filter(
        // The same invite can sit in two connected accounts' calendars —
        // only this account's copy was deleted.
        (item) =>
          !events.some(
            (event) => item.id === event.id && item.accountId === event.accountId,
          ),
      ),
    },
  });
};

// Recurring events are left to the refresh — which occurrences survive
// depends on the rule, and the server is the one to say.
const removeOneOffEventFromStore = (event) => {
  if (event.recurringEventId || event.recurrence) return;
  removeEventsFromStore([event]);
};

// Deletes an event in one of the delete scopes: "this_event" (just this
// occurrence — or a one-off event), "this_and_following_events" (ends the
// series the day before `selectedDate`, "YYYY-MM-DD"), or "all_events" (the
// whole series). Google and Outlook differ in how a series is cut short.
// Rejects only when the Google series master can't be read; the API calls
// themselves log their own failures.
export const deleteEventInScope = ({
  event,
  scope,
  selectedDate,
  setIsLoading = () => {},
}) => {
  if (scope === "this_and_following_events") {
    // All-day occurrences have no dateTime — anchor them to midnight.
    const startTimePart = event.start.dateTime?.split("T")[1] || "00:00:00";
    const dayBeforeSelected = dayjs(`${selectedDate}T${startTimePart}`).subtract(
      1,
      "day",
    );

    if (event.provider === "outlook") {
      return deleteFollowingEvents({
        setIsLoading,
        eventId: event.recurringEventId,
        provider: "outlook",
        untilDate: dayBeforeSelected.format("YYYY-MM-DD"),
        accountId: event.accountId,
      });
    }

    // The instance doesn't carry the series' RRULE, so fetch the master
    // event to read it before patching its `UNTIL`.
    return fetchGoogleEventById({
      eventId: event.recurringEventId,
      calendarId: event.calendarId,
      accountId: event.accountId,
    }).then((seriesMasterEvent) =>
      deleteFollowingEvents({
        setIsLoading,
        eventId: event.recurringEventId,
        calendarId: event.calendarId,
        accountId: event.accountId,
        recurrenceCondition: [
          getNormalizeRecurrenceStatusListInString(
            seriesMasterEvent,
            getISOReplaceMilliSeconds(dayBeforeSelected),
          ),
        ],
      }),
    );
  }

  return deleteEvent({
    setIsLoading,
    eventId: scope === "all_events" ? event.recurringEventId : event.id,
    calendarId: event.calendarId,
    provider: event.provider || "google",
    accountId: event.accountId,
  });
};

// Owns the delete-event flow: the scope radio (this occurrence / this and
// following / the whole series), the confirm alert's open state, and the
// actual delete/deleteFollowing API calls with their differing Google vs.
// Outlook shapes. The list is refreshed in the background afterwards (no
// loading skeleton — fetchEventsAPI's default setter is a no-op).
export default function useDeleteEvent({
  userSelectedFullDate,
  currentYear,
  currentMonth,
}) {
  const [isAlertOverlayOpen, setIsAlertOverlayOpen] = useState(false);
  const [isButtonLoading, setIsButtonLoading] = useState(false);
  const [radioButtonValue, setRadioButtonValue] = useState("this_event");

  const handleChange = (radioValue) => {
    setRadioButtonValue(radioValue);
  };

  const resetDeleteState = () => {
    setIsAlertOverlayOpen(false);
    setIsButtonLoading(false);
    setRadioButtonValue("this_event");
  };

  const handleDeleteEvent = (event) => {
    setIsButtonLoading(true);

    deleteEventInScope({
      event,
      scope: radioButtonValue,
      selectedDate: userSelectedFullDate,
      setIsLoading: setIsButtonLoading,
    })
      .then(() => {
        setIsAlertOverlayOpen(false);
        if (radioButtonValue === "this_event") removeOneOffEventFromStore(event);
        fetchEventsAPI(currentYear, currentMonth);
      })
      .catch((err) => {
        console.log(err);
        setIsButtonLoading(false);
      });
  };

  return {
    isAlertOverlayOpen,
    setIsAlertOverlayOpen,
    isButtonLoading,
    radioButtonValue,
    handleChange,
    resetDeleteState,
    handleDeleteEvent,
  };
}
