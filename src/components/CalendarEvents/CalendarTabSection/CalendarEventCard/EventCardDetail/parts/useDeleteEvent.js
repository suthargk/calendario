import { useState } from "react";

import dayjs from "dayjs";

import {
  deleteEvent,
  deleteFollowingEvents,
  fetchGoogleEventById,
} from "../../../../../../store/services";
import { fetchEventsAPI } from "../../../../../../store/services/utils";
import { getISOReplaceMilliSeconds, getNormalizeRecurrenceStatusListInString } from "../../../../../../utils";

// Owns the delete-event flow: the scope radio (this occurrence / this and
// following / the whole series), the confirm alert's open state, and the
// actual delete/deleteFollowing API calls with their differing Google vs.
// Outlook shapes.
export default function useDeleteEvent({
  userSelectedFullDate,
  currentYear,
  currentMonth,
  setIsEventSectionLoading,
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
          fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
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
            fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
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
        fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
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
