import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import CreateEventSheet from "./index";
import { OPEN_CREATE_EVENT } from "./createEventEvents";
import { formatDate } from "./formatters";
import { fill } from "./repeatLabels";

const TOAST_MS = 3200;
const MAX_CONTACTS = 20;
const WRITER_ROLES = ["owner", "writer"];

// Only calendars the user can add to, and only ones this app syncs — an
// event created on a hidden calendar would vanish from the list the moment
// the sheet closes.
const getWritableCalendars = (calendarList, enabledIds) => {
  const writable = calendarList.filter(
    (calendar) =>
      WRITER_ROLES.includes(calendar.accessRole) &&
      (!enabledIds.length || enabledIds.includes(calendar.id)),
  );
  // The list can be missing when its fetch failed; "primary" is an alias
  // Google accepts in place of the account's own calendar id.
  return writable.length
    ? writable
    : [{ id: "primary", summary: "Google Calendar", primary: true }];
};

// Emails from already-loaded events, most frequent first, as quick picks for
// the guest list.
const getContacts = (events) => {
  const counts = new Map();
  events.forEach((event) =>
    (event.attendees || []).forEach((attendee) => {
      if (!attendee.email || attendee.self || attendee.resource) return;
      const email = attendee.email.toLowerCase();
      counts.set(email, (counts.get(email) || 0) + 1);
    }),
  );
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CONTACTS)
    .map(([email]) => email);
};

const CreatedToast = ({ toast, onDone }) => {
  const { t, language } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(onDone, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, onDone]);

  return (
    // The centering lives on this wrapper: framer-motion owns the inner
    // element's transform, so a Tailwind translate there would be overridden.
    <div className="pointer-events-none absolute inset-x-3 bottom-4 z-50 flex justify-center">
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        className="flex max-w-full items-center gap-2 rounded-full bg-gray-900/90 py-2 pl-3 pr-4 text-[13px] font-medium text-white shadow-lg backdrop-blur dark:bg-slate-100/95 dark:text-slate-900"
      >
        <CheckedRoundedIcon width={16} height={16} className="shrink-0 text-green-400 dark:text-green-600" />
        <span className="truncate">
          {fill(t("eventCreated"), {
            date: formatDate(toast.date, language, { withYear: false }),
          })}
        </span>
      </motion.div>
    </div>
  );
};

const CreateEventHost = ({
  isGoogleSignedIn,
  currentFullDate,
  calendarList,
  enabledIds,
  confirmedEventList,
  cancelledEventList,
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  // The day selected when the sheet opened; kept while it's open so the
  // form's defaults don't shift if the calendar changes underneath it.
  const [openedOnDate, setOpenedOnDate] = useState(currentFullDate);
  const [toast, setToast] = useState(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const calendars = useMemo(
    () => getWritableCalendars(calendarList, enabledIds),
    [calendarList, enabledIds],
  );
  const contacts = useMemo(() => getContacts(confirmedEventList), [confirmedEventList]);

  useEffect(() => {
    const handleOpen = () => {
      if (!isGoogleSignedIn) return;
      setOpenedOnDate(currentFullDate);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_CREATE_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_CREATE_EVENT, handleOpen);
  }, [isGoogleSignedIn, currentFullDate]);

  // Land on the day the event was created for and reload its month, so the
  // new event is right there instead of on a page the user has to go find.
  const handleCreated = (_event, form) => {
    const target = dayjs(form.startDate);
    setIsOpen(false);
    dispatch({ type: SET_CALENDAR_DATE, payload: target });
    fetchEventsAPI(target.year(), target.month(), setIsEventSectionLoading);
    if (target.month() !== currentFullDate.month || target.year() !== currentFullDate.year) {
      fetchHolidayAPI(target.year(), target.month(), setIsHolidaySectionLoading);
    }
    setToast({ date: form.startDate });
  };

  return (
    <>
      <CreateEventSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onCreated={handleCreated}
        selectedDate={openedOnDate}
        calendars={calendars}
        confirmedEventList={confirmedEventList}
        cancelledEventList={cancelledEventList}
        contacts={contacts}
      />
      {createPortal(
        <AnimatePresence>
          {toast && <CreatedToast key={toast.date} toast={toast} onDone={dismissToast} />}
        </AnimatePresence>,
        document.querySelector(".app"),
      )}
    </>
  );
};

const mapStateToProps = (state) => ({
  isGoogleSignedIn: state.user.isSignedIn,
  currentFullDate: state.calendar,
  calendarList: state.calendars.list,
  enabledIds: state.calendars.enabledIds,
  confirmedEventList: state.events.confirmedEventList,
  cancelledEventList: state.events.cancelledEventList,
});

export default connect(mapStateToProps)(CreateEventHost);
