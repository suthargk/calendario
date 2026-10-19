import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion, useDragControls } from "framer-motion";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import { useTranslation } from "../../i18n";
import useTimeFormat from "../../hooks/useTimeFormat";
import AlertOverlay from "../common/AlertOverlay";
import { CreateEventContext } from "./CreateEventContext";
import { DEFAULT_ACCOUNT_ID } from "../../store/selectors";
import { findCalendarAccount } from "./calendarAccounts";
import { createInitialForm, formReducer, getFormError } from "./createEventForm";
import useCreateEventSubmit from "./useCreateEventSubmit";
import useDayAgenda from "./useDayAgenda";
import useEditEventSubmit from "./useEditEventSubmit";
import { PrimaryButton, SecondaryButton, SheetBody, SheetFooter, SheetHeader } from "./parts/ui";
import CalendarAccountView from "./views/CalendarAccountView";
import CalendarView from "./views/CalendarView";
import CustomRepeatView from "./views/CustomRepeatView";
import DescriptionView from "./views/DescriptionView";
import MainView from "./views/MainView";
import OutlookRepeatView from "./views/OutlookRepeatView";
import RepeatView from "./views/RepeatView";
import ScheduleView from "./views/ScheduleView";
import TimeZoneRegionView from "./views/TimeZoneRegionView";
import TimeZoneView from "./views/TimeZoneView";

const VIEWS = {
  main: MainView,
  calendarAccount: CalendarAccountView,
  calendar: CalendarView,
  timezone: TimeZoneView,
  timezoneRegion: TimeZoneRegionView,
  repeat: RepeatView,
  customRepeat: CustomRepeatView,
  outlookRepeat: OutlookRepeatView,
  schedule: ScheduleView,
  description: DescriptionView,
};

// Pages that open as a second sheet stacked over the form instead of
// replacing what's in the first one.
const OVERLAY_VIEWS = new Set([
  "repeat",
  "customRepeat",
  "outlookRepeat",
  "timezone",
  "timezoneRegion",
  "description",
]);
// Overlays short enough to hug their content instead of filling the sheet's
// height, so a compact form isn't left floating over a screenful of white.
const COMPACT_OVERLAYS = new Set(["customRepeat", "outlookRepeat"]);
const OVERLAY_LABEL_KEYS = {
  repeat: "repeat",
  customRepeat: "repeatCustomTitle",
  outlookRepeat: "repeat",
  timezone: "timeZone",
  timezoneRegion: "timeZone",
  description: "description",
};

const DISMISS_DRAG_PX = 110;

const getDefaultCalendarId = (calendars) =>
  (calendars.find((calendar) => calendar.primary) || calendars[0])?.id ?? null;

// The sheet opens on the last calendar the user picked, when it's still a
// real, selectable option (its account still connected, the calendar still
// writable); otherwise on the first connected account's primary calendar,
// so the form never opens with an unusable calendarId.
const getDefaultCalendarState = (calendarAccounts, preferred) => {
  if (preferred) {
    const account = findCalendarAccount(
      calendarAccounts,
      preferred.provider,
      preferred.accountId || DEFAULT_ACCOUNT_ID,
    );
    if (account?.writableCalendars.some((calendar) => calendar.id === preferred.calendarId)) {
      return {
        provider: account.provider,
        accountId: account.accountId,
        calendarId: preferred.calendarId,
      };
    }
  }

  const account = calendarAccounts[0];
  if (!account) return { provider: "google", accountId: DEFAULT_ACCOUNT_ID, calendarId: null };
  return {
    provider: account.provider,
    accountId: account.accountId,
    calendarId: getDefaultCalendarId(account.writableCalendars),
  };
};

// One sheet of the overlay stack (Repeat, then Custom over it): a dimming
// backdrop and the sheet itself. Sheets under the top one stay mounted, so
// they show through behind it instead of the form vanishing back to the
// page below, but nothing in them takes focus or clicks.
const OverlaySheet = ({ view, level, isTop, label, onDismiss, children }) => {
  const dragControls = useDragControls();
  const isCompact = COMPACT_OVERLAYS.has(view.name);

  return (
    <>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onDismiss}
        style={{ zIndex: 31 + level * 2 }}
        className="absolute inset-0 bg-black/30"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 34, stiffness: 380 }}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > DISMISS_DRAG_PX) onDismiss();
        }}
        style={{ zIndex: 32 + level * 2 }}
        className={`absolute inset-x-[13px] bottom-[13px] flex flex-col rounded-[22px] ${
          isCompact ? "max-h-[calc(100%-20px)]" : "top-5"
        } bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:bg-slate-900 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)] dark:ring-1 dark:ring-white/10`}
      >
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
        </div>
        <div
          inert={isTop ? undefined : ""}
          className="flex min-h-0 flex-1 flex-col"
        >
          {children}
        </div>
      </motion.div>
    </>
  );
};

const PANEL_CLASS =
  "absolute inset-x-[13px] bottom-[13px] top-5 z-30 flex flex-col rounded-[22px] bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:bg-slate-900 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)] dark:ring-1 dark:ring-white/10";
const PANEL_ENTER = { y: "100%" };
const PANEL_TRANSITION = { type: "spring", damping: 34, stiffness: 380 };

// The sheet while an event opened for editing loads, or if it couldn't be.
// Same panel as the form, which then takes its place without sliding in
// again.
const EditLoadingContent = ({ status, title, onRetry, onClose }) => {
  const { t } = useTranslation();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-busy={status === "loading"}
        initial={PANEL_ENTER}
        animate={{ y: 0 }}
        exit={PANEL_ENTER}
        transition={PANEL_TRANSITION}
        className={PANEL_CLASS}
      >
        <div className="flex h-5 shrink-0 items-center justify-center">
          <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
        </div>
        <SheetHeader title={title} onClose={onClose} closeLabel={t("close")} />
        <SheetBody className="flex flex-col items-center justify-center gap-2 text-center">
          {status === "loading" ? (
            <>
              <SpinnerIcon width={20} height={20} className="text-gray-400 dark:text-slate-500" />
              <p className="text-[12px] text-gray-500 dark:text-slate-400">{t("loadingEvent")}</p>
            </>
          ) : (
            <>
              <WarningIcon width={20} height={20} className="text-amber-500" />
              <p className="text-[12px] text-gray-700 dark:text-slate-300">{t("loadEventFailed")}</p>
            </>
          )}
        </SheetBody>
        {status === "error" && (
          <SheetFooter>
            <SecondaryButton onClick={onClose}>{t("close")}</SecondaryButton>
            <PrimaryButton onClick={onRetry}>{t("tryAgain")}</PrimaryButton>
          </SheetFooter>
        )}
      </motion.div>
    </>
  );
};

const SheetContent = ({
  selectedDate,
  initialRange,
  preferredCalendar,
  calendarAccounts,
  confirmedEventList,
  cancelledEventList,
  contacts,
  onClose,
  onCreated,
  editing,
  seedForm,
  onSaved,
}) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const dragControls = useDragControls();
  const isEditing = Boolean(editing);
  const isRecurringEdit = Boolean(editing?.event.recurringEventId);

  const [form, dispatch] = useReducer(formReducer, undefined, () =>
    editing
      ? editing.initialForm
      : seedForm ||
        createInitialForm({
          selectedDate,
          initialRange,
          ...getDefaultCalendarState(calendarAccounts, preferredCalendar),
        }),
  );
  const initialSnapshot = useRef(JSON.stringify(form));
  const [stack, setStack] = useState([{ name: "main" }]);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);
  const [isConfirmCreateOpen, setIsConfirmCreateOpen] = useState(false);
  // Editing a recurring event: the "this event / all events" prompt on save.
  const [isScopeOpen, setIsScopeOpen] = useState(false);
  const [saveScope, setSaveScope] = useState("this");

  // The sheet underneath is the last page that isn't an overlay; every
  // overlay page above it gets a sheet of its own, stacked in order.
  const overlayDepth = stack.length - 1 - stack.findLastIndex((entry) => !OVERLAY_VIEWS.has(entry.name));
  const baseIndex = stack.length - 1 - overlayDepth;
  const baseView = stack[baseIndex];
  const isOverlayOpen = overlayDepth > 0;
  const isDirty = JSON.stringify(form) !== initialSnapshot.current;
  const formError = getFormError(form);
  // The account the form is currently set to create the event in.
  const currentAccount = findCalendarAccount(calendarAccounts, form.provider, form.accountId);

  const createSubmit = useCreateEventSubmit({
    form,
    currentAccount,
    onCreated: (event, result) => onCreated(event, form, result),
  });
  const editSubmit = useEditEventSubmit({
    form,
    editing,
    currentAccount,
    onSaved: (result) => onSaved(form, result),
  });
  const { submit, isSubmitting, submitError } = isEditing ? editSubmit : createSubmit;

  // The event being edited isn't a conflict with itself.
  const otherEvents = useMemo(
    () =>
      editing
        ? confirmedEventList.filter(
            (item) => item.id !== editing.event.id || item.accountId !== editing.event.accountId,
          )
        : confirmedEventList,
    [editing, confirmedEventList],
  );
  const agenda = useDayAgenda({ confirmedEventList: otherEvents, cancelledEventList, form });

  // Saving an edit: a recurring event first asks which occurrences change.
  const requestSave = () => {
    if (isRecurringEdit) {
      setIsScopeOpen(true);
    } else {
      submit("this");
    }
  };

  const go = (name, params = {}) =>
    setStack((current) => [...current, { name, ...params }]);
  // `steps` pops several pages at once, e.g. Done on a page opened from
  // another sub-page (custom repeat -> its list) returns straight to the form.
  // Also used directly as an onClick, hence the guard against an event
  // arriving as `steps`.
  const back = (steps) => {
    const count = Number.isInteger(steps) ? steps : 1;
    setStack((current) => current.slice(0, Math.max(1, current.length - count)));
  };
  const requestClose = () => (isDirty ? setIsDiscardOpen(true) : onClose());

  // Cmd/Ctrl+Enter opens the same "create this event on {calendar}?" prompt
  // the footer button does, rather than submitting straight away — the
  // shortcut shouldn't be a way around that confirmation.
  const submitRef = useRef();
  submitRef.current = () => {
    if (formError || isSubmitting || stack.length !== 1) return;
    if (!isEditing) setIsConfirmCreateOpen(true);
    else if (isDirty && !isScopeOpen) requestSave();
  };

  // Capture phase + stopPropagation so Escape backs out of the sheet without
  // also reaching handlers underneath it — same approach as
  // EventDetailOverlay's identical listener.
  const escapeHandlerRef = useRef();
  escapeHandlerRef.current = () => {
    // A date popover handles its own Escape.
    if (document.querySelector("[data-anchored-popover]")) return;
    if (isConfirmCreateOpen) return setIsConfirmCreateOpen(false);
    if (isScopeOpen) return setIsScopeOpen(false);
    if (isDiscardOpen) return setIsDiscardOpen(false);
    if (stack.length > 1) return back(1);
    requestClose();
  };
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        escapeHandlerRef.current();
      }
      // Search's Cmd/Ctrl+K would swap the whole screen out from under the
      // open sheet, taking the draft with it.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.stopPropagation();
      }
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const contextValue = useMemo(
    () => ({
      form,
      dispatch,
      setField: (patch) => dispatch({ type: "set", patch }),
      go,
      back,
      requestClose,
      t,
      language,
      timeFormat,
      calendarAccounts,
      currentAccount,
      agenda,
      contacts,
      formError,
      submit,
      isSubmitting,
      submitError,
      isConfirmCreateOpen,
      setIsConfirmCreateOpen,
      isEditing,
      isRecurringEdit,
      // An edited event's own Meet link, shown instead of the placeholder.
      existingMeetLink: editing?.full.hangoutLink || null,
      isDirty,
      requestSave,
      isScopeOpen,
      setIsScopeOpen,
      saveScope,
      setSaveScope,
    }),
    // go/back/requestClose only close over stable setters and `isDirty`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      form,
      t,
      language,
      timeFormat,
      calendarAccounts,
      currentAccount,
      agenda,
      contacts,
      formError,
      isSubmitting,
      submitError,
      isDirty,
      isConfirmCreateOpen,
      isScopeOpen,
      saveScope,
    ],
  );

  const BaseView = VIEWS[baseView.name];
  const overlayEntries = stack.slice(baseIndex + 1);

  return (
    <CreateEventContext.Provider value={contextValue}>
      <div
        aria-hidden="true"
        onClick={requestClose}
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t(isEditing ? "editEvent" : "createEvent")}
        // An edit's (or a copy's) panel is already up (see EditLoadingContent).
        initial={isEditing || seedForm ? false : PANEL_ENTER}
        animate={{ y: 0 }}
        exit={PANEL_ENTER}
        transition={PANEL_TRANSITION}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > DISMISS_DRAG_PX) requestClose();
        }}
        className={PANEL_CLASS}
      >
        {/* Grab handle: the only part of the sheet that starts a dismiss
            drag, so scrolling the content never fights with it. */}
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
        </div>

        <motion.div
          key={`${baseView.name}-${baseIndex}`}
          initial={{ opacity: 0, x: baseIndex > 0 ? 24 : 0 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          // Nothing behind the stacked sheet should take focus or clicks.
          inert={isOverlayOpen ? "" : undefined}
          className="flex min-h-0 flex-1 flex-col"
        >
          <BaseView view={baseView} />
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {overlayEntries.map((entry, level) => {
          const OverlayView = VIEWS[entry.name];
          return (
            <OverlaySheet
              key={`${entry.name}-${baseIndex + 1 + level}`}
              view={entry}
              level={level}
              isTop={level === overlayEntries.length - 1}
              label={t(OVERLAY_LABEL_KEYS[entry.name])}
              onDismiss={() => back()}
            >
              <OverlayView view={entry} />
            </OverlaySheet>
          );
        })}
      </AnimatePresence>

      <AlertOverlay
        isAlertOverlayOpen={isDiscardOpen}
        setIsAlertOverlayOpen={setIsDiscardOpen}
        icon={<WarningIcon width={20} height={20} className="text-amber-500" />}
        title={t(isEditing ? "discardChangesTitle" : "discardEventTitle")}
        description={t("discardEventDescription")}
        footerAction={
          <div className="flex gap-2 p-3">
            <button
              type="button"
              onClick={() => setIsDiscardOpen(false)}
              className="w-full rounded-lg border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
            >
              {t("keepEditing")}
            </button>
            <button
              type="button"
              onClick={() => {
                // Close the dialog itself too: it lives inside the sheet, which
                // stays mounted while it slides away, so the dialog gets to
                // play its own exit instead of vanishing when the sheet does.
                setIsDiscardOpen(false);
                onClose();
              }}
              className="w-full rounded-lg border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:bg-red-400 dark:border-red-600 dark:bg-red-600"
            >
              {t("discard")}
            </button>
          </div>
        }
      />
    </CreateEventContext.Provider>
  );
};

// Bottom sheet (Apple-style "modal card") over the whole popup. The form
// draft lives in SheetContent, which only mounts while open, so every open
// starts from fresh defaults — or, editing, from the event (`editState`, see
// CreateEventHost).
//
// A duplicate (`editState.mode === "duplicate"`) loads the same way but then
// opens as a new event seeded from the original's form.
const CreateEventSheet = ({ isOpen, onClose, editState, onRetryEdit, ...contentProps }) => {
  const { t } = useTranslation();
  const isEditLoading = editState && editState.status !== "ready";
  const isDuplicate = editState?.mode === "duplicate";

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="create-event"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-30"
        >
          {isEditLoading ? (
            <EditLoadingContent
              status={editState.status}
              title={t(isDuplicate ? "duplicateEvent" : "editEvent")}
              onRetry={onRetryEdit}
              onClose={onClose}
            />
          ) : (
            <SheetContent
              key={editState ? `${editState.mode}-${editState.event.id}` : "create"}
              {...contentProps}
              editing={isDuplicate ? null : editState}
              seedForm={isDuplicate ? editState.initialForm : null}
              onClose={onClose}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};

export default CreateEventSheet;
