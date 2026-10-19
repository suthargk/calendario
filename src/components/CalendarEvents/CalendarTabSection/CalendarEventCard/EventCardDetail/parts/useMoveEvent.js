import { useCallback, useMemo } from "react";

import { useDispatch, useSelector } from "react-redux";

import { getCalendarDisplayName } from "../../../../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../../../../i18n";
import { UPDATE_EVENT } from "../../../../../../store/actions";
import { selectAccount } from "../../../../../../store/selectors";
import { normalizeGoogleEvent } from "../../../../../../store/services";
import { moveGoogleEvent } from "../../../../../../store/services/eventUpdate";
import { fetchEventsAPI } from "../../../../../../store/services/utils";
import { isWritableCalendar } from "../../../../../CreateEvent/calendarAccounts";
import { showAppToast } from "../../../../../CreateEvent/createEventEvents";
import { fill } from "../../../../../CreateEvent/repeatLabels";
import { removeEventsFromStore } from "./useDeleteEvent";

// "Move to calendar": the other calendars of the event's own account it can
// go to, and the move itself. Only Google offers it (Graph has no way to move
// an event between calendars), only for a one-off event the account
// organizes (Google moves a recurring event as a whole series, never one
// occurrence), and only onto a calendar the app shows — anything else
// would make the event vanish from the list.
export default function useMoveEvent(event, canEdit) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const account = useSelector((state) => selectAccount(state, "google", event.accountId));

  const targets = useMemo(() => {
    if (!canEdit || event.provider !== "google" || !event.organizer?.self) return [];
    if (event.recurringEventId || event.recurrence) return [];
    const calendars = account?.calendars || [];
    const enabledIds = account?.enabledIds || [];
    return calendars.filter(
      (calendar) =>
        isWritableCalendar(calendar) && (!enabledIds.length || enabledIds.includes(calendar.id)),
    );
  }, [canEdit, event, account]);

  // Shown in its new calendar straight away; put back if Google refuses.
  const move = useCallback(
    async (calendar) => {
      const name = getCalendarDisplayName(calendar, t);
      const moved = {
        ...event,
        calendarId: calendar.id,
        calendarColor: calendar.backgroundColor,
        calendarName: calendar.summary,
      };
      removeEventsFromStore([event]);
      dispatch({ type: UPDATE_EVENT, payload: moved });

      try {
        const result = await moveGoogleEvent({
          calendarId: event.calendarId || "primary",
          eventId: event.id,
          destination: calendar.id,
          accountId: event.accountId,
        });
        dispatch({
          type: UPDATE_EVENT,
          payload: {
            ...normalizeGoogleEvent(result, calendar.id, calendar.backgroundColor, calendar.summary, event.accountId),
            color: event.color,
          },
        });
        showAppToast(fill(t("eventMovedTo"), { calendar: name }));
      } catch (error) {
        console.log("Unable to move event:", error);
        removeEventsFromStore([moved]);
        dispatch({ type: UPDATE_EVENT, payload: event });
        showAppToast(t("moveEventFailed"), "error");
      }

      const start = new Date(event.start?.dateTime || event.start?.date);
      if (!Number.isNaN(start.getTime())) fetchEventsAPI(start.getFullYear(), start.getMonth());
    },
    [event, dispatch, t],
  );

  return { targets, move };
}
