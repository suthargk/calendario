import { useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import VideoCameraOutlineIcon from "../../../../../assets/icons/VideoCameraOutlineIcon";
import { useTranslation } from "../../../../../i18n";
import EventDetailOverlay from "../../../../common/EventDetailOverlay";
import { openDuplicateEvent, openEditEvent } from "../../../../CreateEvent/createEventEvents";
import useCanEditEvent from "../../../../CreateEvent/useCanEditEvent";
import EventCardDeleteAlert from "./parts/EventCardDeleteAlert";
import EventCardInfoRows from "./parts/EventCardInfoRows";
import EventCardMoreMenu from "./parts/EventCardMoreMenu";
import useDeleteEvent from "./parts/useDeleteEvent";
import useMoreOptionMenu from "./parts/useMoreOptionMenu";
import useMoveEvent from "./parts/useMoveEvent";

const EventCardDetail = ({
  event,
  organizer,
  startTimeFormat,
  endTimeFormat,
  attendees,
  color,
  conferenceData,
  reminders,
  hangoutLink,
  summary,
  location,
  description,
  attachments,
  meetingStatus,
  currentYear,
  currentMonth,
  rsvpSection,
  onEventDetailOverlayClose,
}) => {
  const { t } = useTranslation();

  // Google's events.list (singleEvents=true) expands recurring series into
  // per-occurrence items: each instance carries `recurringEventId` (the
  // series master's id) but never its own `recurrence` RRULE, which only
  // lives on the master.
  const isRecurringEvent = Boolean(event.recurringEventId);

  // Same rationale as the collapsed card: without this an overnight event's
  // time row reads as ending before it starts.
  const isCrossDay =
    Boolean(event.start?.dateTime && event.end?.dateTime) &&
    startTimeFormat.shortDate !== endTimeFormat.shortDate;

  // A cancelled-occurrence skeleton has no organizer at all (see
  // hydrateCancelledEvents in Search/searchUtils/eventHelpers.js) — its
  // organizer row is skipped rather than shown blank.
  const organizerName = organizer?.displayName || organizer?.email;

  const [isEventDetailOverlayOpen, setIsEventDetailOverlayOpen] =
    useState(false);

  // Closing the overlay (Back button or Escape) unmounts whatever inside it
  // currently holds focus, so the browser drops focus back to <body> — in
  // Search that silently breaks arrow-key list navigation, which only
  // engages while the search input itself is focused. Restore focus
  // wherever the caller considers appropriate (Search refocuses its input;
  // the main day list doesn't pass this, so it's a no-op there).
  const closeEventDetailOverlay = () => {
    setIsEventDetailOverlayOpen(false);
    onEventDetailOverlayClose?.();
  };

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
  const deleteFlow = useDeleteEvent({
    currentYear,
    currentMonth,
  });

  return (
    <div className="relative shadow bg-white rounded-xl p-4 -mx-2 font-light dark:bg-slate-700 dark:border dark:border-slate-600">
      <EventCardMoreMenu
        isMoreOptionOpen={moreMenu.isMoreOptionOpen}
        setIsMoreOptionOpen={moreMenu.setIsMoreOptionOpen}
        moreOptionMenuPosition={moreMenu.moreOptionMenuPosition}
        moreOptionButtonRef={moreMenu.moreOptionButtonRef}
        moreOptionMenuRef={moreMenu.moreOptionMenuRef}
        event={event}
        onShowDetail={() => setIsEventDetailOverlayOpen(true)}
        onRequestEdit={canEdit ? () => openEditEvent(event) : undefined}
        onRequestDuplicate={canDuplicate ? () => openDuplicateEvent(event) : undefined}
        onRequestDelete={() => deleteFlow.setIsAlertOverlayOpen(true)}
        moveTargets={moveEvent.targets}
        onMoveToCalendar={moveEvent.move}
      />

      <EventCardInfoRows
        isCrossDay={isCrossDay}
        startTimeFormat={startTimeFormat}
        endTimeFormat={endTimeFormat}
        attendees={attendees}
        color={color}
        reminders={reminders}
        organizerName={organizerName}
        hangoutLink={hangoutLink}
        conferenceData={conferenceData}
        provider={event.provider}
        rsvpSection={rsvpSection}
      />

      {hangoutLink ? (
        <a
          className="flex items-center gap-1.5 rounded-lg text-sm transition-colors duration-200 hover:bg-zinc-900 text-white px-4 py-1.5 font-normal justify-center bg-black dark:bg-slate-600 dark:text-white dark:hover:bg-slate-500"
          href={hangoutLink}
          onClick={(e) => e.stopPropagation()}
          target="_blank"
        >
          <VideoCameraOutlineIcon width={16} height={16} />
          {t("joinMeeting")}
        </a>
      ) : null}

      {createPortal(
        <AnimatePresence>
          {isEventDetailOverlayOpen && (
            <motion.div
              initial={{ left: "100%" }}
              animate={{ left: "0%", border: 0 }}
              exit={{ left: "100%" }}
              transition={{ velocity: 2, mass: 0.5 }}
              className="absolute z-40 top-0 bottom-0 right-0 left-0 bg-white w-full border-l"
            >
              <EventDetailOverlay
                event={event}
                startTimeFormat={startTimeFormat}
                endTimeFormat={endTimeFormat}
                attendees={attendees}
                organizer={organizer}
                conferenceData={conferenceData}
                reminders={reminders}
                hangoutLink={hangoutLink}
                summary={summary}
                description={description}
                location={location}
                attachments={attachments}
                setIsEventDetailOverlayOpen={closeEventDetailOverlay}
                meetingStatus={meetingStatus}
                // The sheet opens under this page, so the page goes first.
                onEditEvent={
                  canEdit
                    ? () => {
                        setIsEventDetailOverlayOpen(false);
                        openEditEvent(event);
                      }
                    : undefined
                }
                onDeleteEvent={() => {
                  setIsEventDetailOverlayOpen(false);
                  deleteFlow.setIsAlertOverlayOpen(true);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.querySelector(".app"),
      )}

      <EventCardDeleteAlert
        event={event}
        isRecurringEvent={isRecurringEvent}
        isAlertOverlayOpen={deleteFlow.isAlertOverlayOpen}
        setIsAlertOverlayOpen={deleteFlow.setIsAlertOverlayOpen}
        isButtonLoading={deleteFlow.isButtonLoading}
        radioButtonValue={deleteFlow.radioButtonValue}
        handleChange={deleteFlow.handleChange}
        handleDeleteEvent={deleteFlow.handleDeleteEvent}
        onCancel={() => {
          deleteFlow.resetDeleteState();
          moreMenu.setIsMoreOptionOpen(false);
        }}
      />
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentYear: state.calendar.year,
    currentMonth: state.calendar.month,
  };
};

export default connect(mapStateToProps, null)(EventCardDetail);
