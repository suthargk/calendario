import { useState } from "react";

import dayjs from "dayjs";

import {
  deleteEvent,
  deleteFollowingEvents,
  fetchGoogleEventById,
} from "../../../../../../store/services";
import { useTranslation } from "../../../../../../i18n";
import { ADD_EVENTS } from "../../../../../../store/actions";
import store from "../../../../../../store/reducers";
import { fetchEventsAPI } from "../../../../../../store/services/utils";
import { getISOReplaceMilliSeconds, getNormalizeRecurrenceStatusListInString } from "../../../../../../utils";
import { showAppToast } from "../../../../../CreateEvent/createEventEvents";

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
    // Lets the month cache drop them from its copies too.
    meta: { removedEvents: events },
  });
};

// Recurring events are left to the refresh — which occurrences survive
// depends on the rule, and the server is the one to say.
const removeOneOffEventFromStore = (event) => {
  if (event.recurringEventId || event.recurrence) return;
  removeEventsFromStore([event]);
};

// Where an occurrence sits in its series: its original slot if it was
// moved (Google's originalStartTime), else its start. All-day dates read as
// local midnight. "This and following" is cut from here — not from the day
// selected in the strip, which isn't the occurrence's day when it's picked
// from a later timeline column (or, for Outlook, whose times are UTC, when
// it's early enough in the morning to fall on the previous UTC day).
export const getOccurrenceStart = (event) => {
  const time = event.originalStartTime || event.start || {};
  return dayjs(time.dateTime || time.date);
};

// Deletes an event in one of the delete scopes: "this_event" (just this
// occurrence — or a one-off event), "this_and_following_events" (ends the
// series just before this occurrence), or "all_events" (the whole series).
// Google and Outlook differ in how a series is cut short. Rejects when the
// provider refuses (or the Google series master can't be read), so callers
// never report a delete that didn't happen.
export const deleteEventInScope = ({
  event,
  scope,
  setIsLoading = () => {},
}) => {
  if (scope === "this_and_following_events") {
    const occurrenceStart = getOccurrenceStart(event);
    const dayBeforeOccurrence = occurrenceStart.subtract(1, "day");

    if (event.provider === "outlook") {
      return deleteFollowingEvents({
        setIsLoading,
        eventId: event.recurringEventId,
        provider: "outlook",
        occurrenceId: event.id,
        occurrenceDate: occurrenceStart.format("YYYY-MM-DD"),
        accountId: event.accountId,
      });
    }

    // The instance doesn't carry the series' RRULE, so fetch the master
    // event to read it before patching its `UNTIL`.
    return fetchGoogleEventById({
      eventId: event.recurringEventId,
      calendarId: event.calendarId,
      accountId: event.accountId,
    }).then((seriesMasterEvent) => {
      // From the series' first occurrence on, nothing is left to keep — an
      // UNTIL before the series even starts — so the whole series goes.
      const seriesStart = seriesMasterEvent.start?.dateTime || seriesMasterEvent.start?.date;
      if (seriesStart && dayBeforeOccurrence.isBefore(dayjs(seriesStart), "day")) {
        return deleteEvent({
          setIsLoading,
          eventId: event.recurringEventId,
          calendarId: event.calendarId,
          provider: "google",
          accountId: event.accountId,
        });
      }

      return deleteFollowingEvents({
        setIsLoading,
        eventId: event.recurringEventId,
        calendarId: event.calendarId,
        accountId: event.accountId,
        recurrenceCondition: [
          getNormalizeRecurrenceStatusListInString(
            seriesMasterEvent,
            getISOReplaceMilliSeconds(dayBeforeOccurrence),
          ),
        ],
      });
    });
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
export default function useDeleteEvent({ currentYear, currentMonth }) {
  const { t } = useTranslation();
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
        showAppToast(t("deleteEventFailed"), "error");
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
