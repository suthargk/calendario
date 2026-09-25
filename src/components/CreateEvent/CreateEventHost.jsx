import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import { setCalendarEnabled } from "../../store/services/calendarList";
import { setOutlookCalendarEnabled } from "../../store/services/outlookCalendarList";
import { getStorageValue, LAST_SELECTED_CALENDAR_KEY } from "../../store/services/storage";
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
// the sheet closes. `fallback` covers the list being missing (fetch failed):
// Google accepts "primary" as an alias for the account's own calendar id,
// while Graph's equivalent is a null id routed to /me/events.
const getWritableCalendars = (calendarList, enabledIds, fallback) => {
  const writable = calendarList.filter(
    (calendar) =>
      WRITER_ROLES.includes(calendar.accessRole) &&
      (!enabledIds.length || enabledIds.includes(calendar.id)),
  );
  return writable.length ? writable : [fallback];
};

const GOOGLE_FALLBACK_CALENDAR = { id: "primary", summary: "Google Calendar", primary: true };
const OUTLOOK_FALLBACK_CALENDAR = { id: null, summary: "Calendar", primary: true };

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
          {toast.attachmentsFailed
            ? t("eventCreatedAttachmentsFailed")
            : fill(t("eventCreated"), {
                date: formatDate(toast.date, language, { withYear: false }),
              })}
        </span>
      </motion.div>
    </div>
  );
};

const CreateEventHost = ({
  isGoogleSignedIn,
  isOutlookSignedIn,
  googleEmail,
  outlookEmail,
  currentFullDate,
  calendarList,
  enabledIds,
  outlookCalendarList,
  outlookEnabledIds,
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
  // A time range picked by dragging on the day timeline, or null for the
  // default (see openCreateEventWithRange).
  const [openedRange, setOpenedRange] = useState(null);
  // The last calendar the user picked, read fresh from storage each time the
  // sheet opens (see CalendarView, which writes it back on Done) so the
  // sheet reopens on it — even after the whole popup was closed and reopened.
  const [preferredCalendar, setPreferredCalendar] = useState(null);
  const [toast, setToast] = useState(null);
  const dismissToast = useCallback(() => setToast(null), []);

  // Empty (not the fallback placeholder) for a provider the user hasn't
  // connected, so the merged calendar picker never offers an account that
  // isn't actually signed in.
  const googleCalendars = useMemo(
    () =>
      isGoogleSignedIn
        ? getWritableCalendars(calendarList, enabledIds, GOOGLE_FALLBACK_CALENDAR)
        : [],
    [isGoogleSignedIn, calendarList, enabledIds],
  );
  const outlookCalendars = useMemo(
    () =>
      isOutlookSignedIn
        ? getWritableCalendars(outlookCalendarList, outlookEnabledIds, OUTLOOK_FALLBACK_CALENDAR)
        : [],
    [isOutlookSignedIn, outlookCalendarList, outlookEnabledIds],
  );
  // The full lists (including read-only calendars), for the "Other
  // calendars" section of the Choose Calendar step — never used as a source
  // of selectable calendarIds, only for display.
  const googleAllCalendars = isGoogleSignedIn ? calendarList : [];
  const outlookAllCalendars = isOutlookSignedIn ? outlookCalendarList : [];
  // The sheet opens on whichever provider is connected — Google first if
  // both are — and the user can switch accounts from the Calendar picker.
  const defaultProvider = isGoogleSignedIn ? "google" : "outlook";
  const contacts = useMemo(() => getContacts(confirmedEventList), [confirmedEventList]);

  useEffect(() => {
    const handleOpen = async (event) => {
      if (!isGoogleSignedIn && !isOutlookSignedIn) return;
      const range = event.detail?.range ?? null;
      const stored = await getStorageValue(LAST_SELECTED_CALENDAR_KEY, null);
      setPreferredCalendar(stored);
      setOpenedOnDate(currentFullDate);
      setOpenedRange(range);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_CREATE_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_CREATE_EVENT, handleOpen);
  }, [isGoogleSignedIn, isOutlookSignedIn, currentFullDate]);

  // Land on the day the event was created for and reload its month, so the
  // new event is right there instead of on a page the user has to go find.
  const handleCreated = async (_event, form, { attachmentsFailed = false } = {}) => {
    const target = dayjs(form.startDate);
    setIsOpen(false);
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

    // The event was created on this calendar regardless of whether it was
    // enabled in Settings — enable it too, or the event the user just made
    // would stay invisible in the day view they're about to land on.
    const isOutlook = form.provider === "outlook";
    const currentEnabledIds = isOutlook ? outlookEnabledIds : enabledIds;
    if (!currentEnabledIds.includes(form.calendarId)) {
      await (isOutlook
        ? setOutlookCalendarEnabled(form.calendarId, true)
        : setCalendarEnabled(form.calendarId, true));
    }

    // Refresh quietly in the background — the list shouldn't flash to its
    // loading skeleton just because an event was added. The exception is an
    // event on another month: that month isn't loaded yet, so there's nothing
    // to keep showing and the skeleton is the honest state.
    const isOtherMonth =
      target.month() !== currentFullDate.month || target.year() !== currentFullDate.year;
    fetchEventsAPI(
      target.year(),
      target.month(),
      isOtherMonth ? setIsEventSectionLoading : undefined,
    );
    if (isOtherMonth) {
      fetchHolidayAPI(target.year(), target.month(), setIsHolidaySectionLoading);
    }
    setToast({ date: form.startDate, attachmentsFailed });
  };

  return (
    <>
      <CreateEventSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onCreated={handleCreated}
        selectedDate={openedOnDate}
        initialRange={openedRange}
        provider={defaultProvider}
        preferredCalendar={preferredCalendar}
        googleCalendars={googleCalendars}
        outlookCalendars={outlookCalendars}
        googleAllCalendars={googleAllCalendars}
        outlookAllCalendars={outlookAllCalendars}
        googleEmail={googleEmail}
        outlookEmail={outlookEmail}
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
  isOutlookSignedIn: state.outlookUser.isSignedIn,
  googleEmail: state.user.profile?.email,
  outlookEmail: state.outlookUser.profile?.email,
  currentFullDate: state.calendar,
  calendarList: state.calendars.list,
  enabledIds: state.calendars.enabledIds,
  outlookCalendarList: state.outlookCalendars.list,
  outlookEnabledIds: state.outlookCalendars.enabledIds,
  confirmedEventList: state.events.confirmedEventList,
  cancelledEventList: state.events.cancelledEventList,
});

export default connect(mapStateToProps)(CreateEventHost);
