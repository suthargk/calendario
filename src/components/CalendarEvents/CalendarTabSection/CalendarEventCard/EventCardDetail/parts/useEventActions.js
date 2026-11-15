import { useSelector } from "react-redux";

import useCanEditEvent from "../../../../../CreateEvent/useCanEditEvent";
import useDeleteEvent from "./useDeleteEvent";
import useMoreOptionMenu from "./useMoreOptionMenu";
import useMoveEvent from "./useMoveEvent";

// What an event's "More" menu needs: whether it can be edited or copied, the
// menu's own state, "Move to calendar", and the delete flow. Shared by the
// open card (EventCardDetail) and the timeline's right-click menu.
export default function useEventActions(event) {
  const canEdit = useCanEditEvent(event);
  const moreMenu = useMoreOptionMenu();
  const moveEvent = useMoveEvent(event, canEdit);
  // A copy is a new event in the user's own calendar, so any Google or
  // Outlook event can be duplicated — Zoom meetings have no calendar to
  // copy into, and a placeholder still being saved has nothing to copy yet.
  const canDuplicate =
    (event.provider === "google" || event.provider === "outlook") &&
    event.status !== "cancelled" &&
    !event.isPending;
  const currentYear = useSelector((state) => state.calendar.year);
  const currentMonth = useSelector((state) => state.calendar.month);
  const deleteFlow = useDeleteEvent({ currentYear, currentMonth });

  return { canEdit, canDuplicate, moreMenu, moveEvent, deleteFlow };
}
