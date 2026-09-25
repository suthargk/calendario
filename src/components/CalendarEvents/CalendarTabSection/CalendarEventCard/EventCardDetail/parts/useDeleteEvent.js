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

// Takes a one-off event out of the store straight away, so it disappears the
// moment the delete goes through instead of lingering until the background
// refresh lands. Recurring events are left to that refresh — which
// occurrences survive depends on the rule, and the server is the one to say.
const removeOneOffEventFromStore = (event) => {
  if (event.recurringEventId || event.recurrence) return;

  const { confirmedEventList, cancelledEventList } = store.getState().events;
  store.dispatch({
    type: ADD_EVENTS,
    payload: {
      items: [...confirmedEventList, ...cancelledEventList].filter(
        (item) => item.id !== event.id,
      ),
    },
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

    if (radioButtonValue === "this_and_following_events") {
      // All-day occurrences have no dateTime — anchor them to midnight.
      const startTimePart = event.start.dateTime?.split("T")[1] || "00:00:00";
      const userSelectedDateTime = dayjs(
        `${userSelectedFullDate}T${startTimePart}`,
      );
      const dayBeforeSelected = userSelectedDateTime.subtract(1, "day");

      if (event.provider === "outlook") {
        deleteFollowingEvents({
          setIsLoading: setIsButtonLoading,
          eventId: event.recurringEventId,
          provider: "outlook",
          untilDate: dayBeforeSelected.format("YYYY-MM-DD"),
        }).then(() => {
          setIsAlertOverlayOpen(false);
          fetchEventsAPI(currentYear, currentMonth);
        });
      } else {
        const userSelectedDateFormat =
          getISOReplaceMilliSeconds(dayBeforeSelected);

        // The instance doesn't carry the series' RRULE, so fetch the master
        // event to read it before patching its `UNTIL`.
        fetchGoogleEventById({
          eventId: event.recurringEventId,
          calendarId: event.calendarId,
        })
          .then((seriesMasterEvent) => {
            const normalizeRecurrenceStatusInString =
              getNormalizeRecurrenceStatusListInString(
                seriesMasterEvent,
                userSelectedDateFormat,
              );

            return deleteFollowingEvents({
              setIsLoading: setIsButtonLoading,
              eventId: event.recurringEventId,
              calendarId: event.calendarId,
              recurrenceCondition: [normalizeRecurrenceStatusInString],
            });
          })
          .then(() => {
            setIsAlertOverlayOpen(false);
            fetchEventsAPI(currentYear, currentMonth);
          })
          .catch((err) => {
            console.log(err);
            setIsButtonLoading(false);
          });
      }
    } else {
      deleteEvent({
        setIsLoading: setIsButtonLoading,
        eventId:
          radioButtonValue === "all_events" ? event.recurringEventId : event.id,
        calendarId: event.calendarId,
        provider: event.provider || "google",
      }).then(() => {
        setIsAlertOverlayOpen(false);
        if (radioButtonValue === "this_event") removeOneOffEventFromStore(event);
        fetchEventsAPI(currentYear, currentMonth);
      });
    }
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
