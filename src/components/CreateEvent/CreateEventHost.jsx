import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import { selectHasCalendarAccount } from "../../store/selectors";
import { setCalendarEnabled } from "../../store/services/calendarList";
import { setOutlookCalendarEnabled } from "../../store/services/outlookCalendarList";
import { getStorageValue, LAST_SELECTED_CALENDAR_KEY } from "../../store/services/storage";
import { fetchEventForEdit } from "../../store/services";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import { buildCalendarAccounts, findCalendarAccount, isWritableCalendar } from "./calendarAccounts";
import CreateEventSheet from "./index";
import {
  OPEN_CREATE_EVENT,
  OPEN_DUPLICATE_EVENT,
  OPEN_EDIT_EVENT,
  OPEN_EDIT_TASK,
  SHOW_APP_TOAST,
} from "./createEventEvents";
import { createFormFromEvent } from "./editEventForm";
import { formatDate } from "./formatters";
import { fill } from "./repeatLabels";

const TOAST_MS = 3200;
const MAX_CONTACTS = 20;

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

// A copy starts from the original's form, minus what can't carry over: the
// files already on it (those belong to the original) — and, when the
// original sits on a calendar the user can't add to (someone else's shared
// one), it lands on the account's first writable calendar instead.
const createDuplicateForm = (event, full, account) => {
  const form = createFormFromEvent(event, full);
  const calendar = account?.allCalendars.find(({ id }) => id === form.calendarId);
  const calendarId =
    calendar && !isWritableCalendar(calendar) ? account.writableCalendars[0]?.id ?? null : form.calendarId;
  return { ...form, calendarId, existingAttachments: [] };
};

const getToastText = (toast, t, language) => {
  if (toast.text) return toast.text;
  if (toast.attachmentsFailed) {
    return t(toast.isUpdate ? "eventUpdatedAttachmentsFailed" : "eventCreatedAttachmentsFailed");
  }
  return fill(t(toast.isUpdate ? "eventUpdated" : "eventCreated"), {
    date: formatDate(toast.date, language, { withYear: false }),
  });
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
        {toast.tone === "error" ? (
          <WarningIcon width={16} height={16} className="shrink-0 text-amber-400 dark:text-amber-600" />
        ) : (
          <CheckedRoundedIcon width={16} height={16} className="shrink-0 text-green-400 dark:text-green-600" />
        )}
        <span className="truncate">{getToastText(toast, t, language)}</span>
      </motion.div>
    </div>
  );
};

const CreateEventHost = ({
  hasCalendarAccount,
  hasTaskTargets,
  googleAccounts,
  outlookAccounts,
  currentFullDate,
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
  // Fields to start a new event with (a template, or text sent from the
  // right-click menu / address bar) — see applyPrefill in createEventForm.js.
  const [prefill, setPrefill] = useState(null);
  // The last calendar the user picked, read fresh from storage each time the
  // sheet opens (see CalendarView, which writes it back on Done) so the
  // sheet reopens on it — even after the whole popup was closed and reopened.
  const [preferredCalendar, setPreferredCalendar] = useState(null);
  // The event being edited: { status: "loading" | "error", event } while its
  // full record loads, then { status: "ready", event, full, initialForm };
  // null when the sheet creates a new event.
  const [editState, setEditState] = useState(null);
  const [toast, setToast] = useState(null);
  // "event" or "task" — which side of the sheet is showing — and, for a
  // task, { task (when editing), initialTitle, isSwitch }; for an event
  // switched to from the Task side, { title }.
  const [kind, setKind] = useState("event");
  const [taskState, setTaskState] = useState(null);
  const [eventSwitch, setEventSwitch] = useState(null);
  const dismissToast = useCallback(() => setToast(null), []);

  // Every connected Google and Outlook account with its calendars — the
  // sheet opens on the last-used calendar (or the first account's primary)
  // and the user can switch between accounts from the Calendar picker.
  const calendarAccounts = useMemo(
    () => buildCalendarAccounts(googleAccounts, outlookAccounts),
    [googleAccounts, outlookAccounts],
  );
  const contacts = useMemo(() => getContacts(confirmedEventList), [confirmedEventList]);

  useEffect(() => {
    const handleOpen = async (event) => {
      if (!hasCalendarAccount) return;
      const range = event.detail?.range ?? null;
      const stored = await getStorageValue(LAST_SELECTED_CALENDAR_KEY, null);
      setPreferredCalendar(stored);
      setOpenedOnDate(currentFullDate);
      setOpenedRange(range);
      setPrefill(event.detail?.prefill ?? null);
      // Ask's "Edit details": a new event already filled in.
      const seedForm = event.detail?.seedForm ?? null;
      setEditState(seedForm ? { status: "ready", mode: "seed", event: { id: `seed-${Date.now()}` }, initialForm: seedForm } : null);
      setEventSwitch(null);
      const isTask = event.detail?.kind === "task" && hasTaskTargets;
      setKind(isTask ? "task" : "event");
      setTaskState(isTask ? { task: null, initialTitle: "", isSwitch: false } : null);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_CREATE_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_CREATE_EVENT, handleOpen);
  }, [hasCalendarAccount, hasTaskTargets, currentFullDate]);

  useEffect(() => {
    const handleOpenEditTask = (e) => {
      const task = e.detail?.task;
      if (!task) return;
      setOpenedOnDate(currentFullDate);
      setEditState(null);
      setKind("task");
      setTaskState({ task, initialTitle: "", isSwitch: false });
      setIsOpen(true);
    };
    window.addEventListener(OPEN_EDIT_TASK, handleOpenEditTask);
    return () => window.removeEventListener(OPEN_EDIT_TASK, handleOpenEditTask);
  }, [currentFullDate]);

  // The sheet's Event / Task toggle: the other side takes over in place,
  // with the title typed so far.
  const handleSwitchKind = (nextKind, title) => {
    if (nextKind === "task") {
      setTaskState({ task: null, initialTitle: title, isSwitch: true });
    } else {
      setEventSwitch({ title });
      setEditState(null);
    }
    setKind(nextKind);
  };

  // The list's copy of an event is only a summary (an Outlook one has just a
  // preview of its body), so the sheet opens on a loading state while the
  // full event is fetched, and the form is filled from that. `mode` is
  // "edit", or "duplicate" for a new event seeded from this one.
  const loadEditEvent = useCallback(async (event, mode = "edit", prepareForm = null) => {
    setEditState({ status: "loading", event, mode });
    try {
      const full = await fetchEventForEdit({
        provider: event.provider,
        eventId: event.id,
        calendarId: event.calendarId,
        accountId: event.accountId,
      });
      const initialForm =
        mode === "duplicate"
          ? createDuplicateForm(
              event,
              full,
              findCalendarAccount(calendarAccounts, event.provider, event.accountId),
            )
          : createFormFromEvent(event, full);
      // Ask's "Edit details" opens the edit sheet with its changes already
      // laid over the form (initialForm stays the event as it is, so saving
      // sends exactly those changes).
      const seedForm = prepareForm && mode === "edit" ? prepareForm(initialForm) : null;
      setEditState((current) =>
        current?.event === event ? { status: "ready", event, full, initialForm, seedForm, mode } : current,
      );
    } catch (error) {
      console.log("Unable to load event for editing:", error);
      setEditState((current) => (current?.event === event ? { status: "error", event, mode } : current));
    }
  }, [calendarAccounts]);

  useEffect(() => {
    const handleOpenEdit = (e) => {
      const event = e.detail?.event;
      if (!event || !findCalendarAccount(calendarAccounts, event.provider, event.accountId)) return;
      setKind("event");
      setIsOpen(true);
      loadEditEvent(event, "edit", e.detail?.prepareForm || null);
    };
    const handleOpenDuplicate = (e) => {
      const event = e.detail?.event;
      if (!event || !findCalendarAccount(calendarAccounts, event.provider, event.accountId)) return;
      setKind("event");
      setIsOpen(true);
      loadEditEvent(event, "duplicate");
    };
    const handleToast = (e) => setToast({ ...e.detail, date: Date.now() });
    window.addEventListener(OPEN_EDIT_EVENT, handleOpenEdit);
    window.addEventListener(OPEN_DUPLICATE_EVENT, handleOpenDuplicate);
    window.addEventListener(SHOW_APP_TOAST, handleToast);
    return () => {
      window.removeEventListener(OPEN_EDIT_EVENT, handleOpenEdit);
      window.removeEventListener(OPEN_DUPLICATE_EVENT, handleOpenDuplicate);
      window.removeEventListener(SHOW_APP_TOAST, handleToast);
    };
  }, [calendarAccounts, loadEditEvent]);

  // Land on the day the event was created for and reload its month, so the
  // new event is right there instead of on a page the user has to go find.
  const handleCreated = async (_event, form, { attachmentsFailed = false } = {}) => {
    const target = dayjs(form.startDate);
    setIsOpen(false);
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

    // The event was created on this calendar regardless of whether it was
    // enabled in Settings — enable it too, or the event the user just made
    // would stay invisible in the day view they're about to land on.
    // (Not for the "primary"/null placeholder used when the calendar list
    // couldn't be loaded — there's no real calendar id to enable.)
    const account = findCalendarAccount(calendarAccounts, form.provider, form.accountId);
    const isPlaceholder = form.calendarId === null || form.calendarId === "primary";
    if (account && !isPlaceholder && !account.enabledIds.includes(form.calendarId)) {
      await (form.provider === "outlook"
        ? setOutlookCalendarEnabled(form.calendarId, true, form.accountId)
        : setCalendarEnabled(form.calendarId, true, form.accountId));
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

  // Same landing as after creating: the day the event now starts on, with
  // its month reloaded quietly — and the month it was moved away from too,
  // if that's a different one.
  const handleSaved = (form, { attachmentsFailed = false } = {}) => {
    const target = dayjs(form.startDate);
    const original = dayjs(editState?.initialForm.startDate ?? form.startDate);
    setIsOpen(false);
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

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
    if (!original.isSame(target, "month")) fetchEventsAPI(original.year(), original.month());
    setToast({ date: form.startDate, attachmentsFailed, isUpdate: true });
  };

  return (
    <>
      <CreateEventSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onCreated={handleCreated}
        editState={editState}
        onRetryEdit={() => editState && loadEditEvent(editState.event, editState.mode)}
        onSaved={handleSaved}
        selectedDate={openedOnDate}
        initialRange={openedRange}
        prefill={prefill}
        preferredCalendar={preferredCalendar}
        calendarAccounts={calendarAccounts}
        confirmedEventList={confirmedEventList}
        cancelledEventList={cancelledEventList}
        contacts={contacts}
        kind={kind}
        taskState={taskState}
        eventSwitch={eventSwitch}
        onSwitchKind={handleSwitchKind}
        canSwitchToTask={hasTaskTargets}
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
  hasCalendarAccount: selectHasCalendarAccount(state),
  hasTaskTargets: Object.values(state.tasks.access).includes("connected"),
  googleAccounts: state.accounts.google,
  outlookAccounts: state.accounts.outlook,
  currentFullDate: state.calendar,
  confirmedEventList: state.events.confirmedEventList,
  cancelledEventList: state.events.cancelledEventList,
});

export default connect(mapStateToProps)(CreateEventHost);
