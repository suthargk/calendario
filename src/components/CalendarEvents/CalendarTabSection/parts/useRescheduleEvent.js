import { useCallback, useRef, useState } from "react";

import dayjs from "dayjs";
import { useDispatch } from "react-redux";

import { UPDATE_EVENT } from "../../../../store/actions";
import { deleteEvent } from "../../../../store/services";
import { fetchEventsAPI } from "../../../../store/services/utils";
import { getSubmitError } from "../../../CreateEvent/useCreateEventSubmit";
import { removeEventsFromStore } from "../CalendarEventCard/EventCardDetail/parts/useDeleteEvent";
import { createEventCopy } from "./duplicateEvent";
import { saveEventTimes, withEventTimes } from "./rescheduleEvent";

// Saves an event dropped at a new time on the timeline — or, dragged with Alt
// held, a copy of it (`duplicate`). The list shows the result straight away;
// if the provider refuses, it goes back to how it was. `toast` is what to
// tell the user: { kind: "saved", event, previous } or { kind: "copied",
// event } (either with an undo), or { kind: "error", error }.
export default function useRescheduleEvent() {
  const dispatch = useDispatch();
  const [toast, setToast] = useState(null);
  // Bumped on every save, so a slow request's toast can't replace a newer one.
  const latestSave = useRef(0);

  const reschedule = useCallback(
    async (event, start, end, { isUndo = false } = {}) => {
      const saveId = ++latestSave.current;
      const moved = withEventTimes(event, start, end);
      dispatch({ type: UPDATE_EVENT, payload: moved });
      setToast(null);

      try {
        await saveEventTimes(event, start, end);
        if (!isUndo && saveId === latestSave.current) {
          setToast({ id: saveId, kind: "saved", event: moved, previous: event });
        }
      } catch (error) {
        console.log("Unable to move event:", error);
        dispatch({ type: UPDATE_EVENT, payload: event });
        if (saveId === latestSave.current) {
          setToast({ id: saveId, kind: "error", error: getSubmitError(error, "updateEventFailed") });
        }
      }
    },
    [dispatch],
  );

  // The copy shows at once as a placeholder (its own temporary id), swapped
  // for the real event when the provider answers — then the month reloads
  // quietly, to pick up everything the provider filled in.
  const duplicate = useCallback(
    async (event, start, end) => {
      const saveId = ++latestSave.current;
      const placeholder = {
        ...withEventTimes(event, start, end),
        id: `copy-${saveId}-${event.id}`,
        recurringEventId: undefined,
        attendees: [],
        hangoutLink: undefined,
        organizer: { ...event.organizer, self: true },
        // Not saved yet: nothing can be done to it until it is.
        isPending: true,
      };
      dispatch({ type: UPDATE_EVENT, payload: placeholder });
      setToast(null);

      try {
        const copy = await createEventCopy(event, start, end);
        removeEventsFromStore([placeholder]);
        dispatch({ type: UPDATE_EVENT, payload: { ...copy, color: event.color } });
        if (saveId === latestSave.current) setToast({ id: saveId, kind: "copied", event: copy });
        const day = dayjs(start);
        fetchEventsAPI(day.year(), day.month());
      } catch (error) {
        console.log("Unable to duplicate event:", error);
        removeEventsFromStore([placeholder]);
        if (saveId === latestSave.current) {
          setToast({ id: saveId, kind: "error", error: getSubmitError(error, "duplicateEventFailed") });
        }
      }
    },
    [dispatch],
  );

  const undo = useCallback(() => {
    if (toast?.kind === "copied") {
      const { event } = toast;
      removeEventsFromStore([event]);
      const day = dayjs(event.start.dateTime);
      deleteEvent({
        setIsLoading: () => {},
        eventId: event.id,
        calendarId: event.calendarId || "primary",
        provider: event.provider,
        accountId: event.accountId,
      })
        .catch((error) => console.log("Unable to undo the copy:", error))
        .finally(() => fetchEventsAPI(day.year(), day.month()));
      return;
    }
    if (toast?.kind !== "saved") return;
    const { event, previous } = toast;
    reschedule(event, new Date(previous.start.dateTime), new Date(previous.end.dateTime), {
      isUndo: true,
    });
  }, [toast, reschedule]);

  const dismissToast = useCallback(() => setToast(null), []);

  return { reschedule, duplicate, toast, undo, dismissToast };
}
