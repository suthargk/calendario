import { useEffect, useRef } from "react";

import { openDuplicateEvent, openEditEvent } from "../../../../../CreateEvent/createEventEvents";
import EventCardDeleteAlert from "./EventCardDeleteAlert";
import EventCardMoreMenu from "./EventCardMoreMenu";
import useEventActions from "./useEventActions";

// An event's "More" menu on its own, at a point (a right-click on the
// timeline), with no card around it. "View details" goes to `onShowDetail`.
// Calls `onClose` once the menu — and the delete alert, if it led there —
// has closed.
const EventContextMenu = ({ event, point, onShowDetail, onClose }) => {
  const { canEdit, canDuplicate, moreMenu, moveEvent, deleteFlow } = useEventActions(event);
  const { openAt, isMoreOptionOpen } = moreMenu;
  const hasOpened = useRef(false);

  useEffect(() => {
    openAt(point);
  }, [openAt, point]);

  // Done once it has been open and nothing is left showing.
  useEffect(() => {
    if (isMoreOptionOpen || deleteFlow.isAlertOverlayOpen) hasOpened.current = true;
    else if (hasOpened.current) onClose();
  }, [isMoreOptionOpen, deleteFlow.isAlertOverlayOpen, onClose]);

  return (
    <>
      <EventCardMoreMenu
        hideTrigger
        isMoreOptionOpen={isMoreOptionOpen}
        setIsMoreOptionOpen={moreMenu.setIsMoreOptionOpen}
        moreOptionMenuPosition={moreMenu.moreOptionMenuPosition}
        moreOptionButtonRef={moreMenu.moreOptionButtonRef}
        moreOptionMenuRef={moreMenu.moreOptionMenuRef}
        event={event}
        onShowDetail={onShowDetail}
        onRequestEdit={canEdit ? () => openEditEvent(event) : undefined}
        onRequestDuplicate={canDuplicate ? () => openDuplicateEvent(event) : undefined}
        onRequestDelete={() => deleteFlow.setIsAlertOverlayOpen(true)}
        moveTargets={moveEvent.targets}
        onMoveToCalendar={moveEvent.move}
      />
      <EventCardDeleteAlert
        event={event}
        isRecurringEvent={Boolean(event.recurringEventId)}
        isAlertOverlayOpen={deleteFlow.isAlertOverlayOpen}
        setIsAlertOverlayOpen={deleteFlow.setIsAlertOverlayOpen}
        isButtonLoading={deleteFlow.isButtonLoading}
        radioButtonValue={deleteFlow.radioButtonValue}
        handleChange={deleteFlow.handleChange}
        handleDeleteEvent={deleteFlow.handleDeleteEvent}
        onCancel={() => deleteFlow.resetDeleteState()}
      />
    </>
  );
};

export default EventContextMenu;
