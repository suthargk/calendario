import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion, useDragControls } from "framer-motion";

import WarningIcon from "../../assets/icons/WarningIcon";
import { useTranslation } from "../../i18n";
import useTimeFormat from "../../hooks/useTimeFormat";
import AlertOverlay from "../common/AlertOverlay";
import { CreateEventContext } from "./CreateEventContext";
import { createInitialForm, formReducer, getFormError } from "./createEventForm";
import useCreateEventSubmit from "./useCreateEventSubmit";
import useDayAgenda from "./useDayAgenda";
import CalendarAccountView from "./views/CalendarAccountView";
import CalendarView from "./views/CalendarView";
import CustomRepeatView from "./views/CustomRepeatView";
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
};

// Pages that open as a second sheet stacked over the form instead of
// replacing what's in the first one.
const OVERLAY_VIEWS = new Set([
  "repeat",
  "customRepeat",
  "outlookRepeat",
  "timezone",
  "timezoneRegion",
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
};

const DISMISS_DRAG_PX = 110;

const getDefaultCalendarId = (calendars) =>
  (calendars.find((calendar) => calendar.primary) || calendars[0])?.id || null;

// The sheet opens on the last calendar the user picked, when it's still a
// real, selectable option; otherwise falls back to the default provider's
// primary calendar, or the other provider's if that one has no calendars yet
// (e.g. still loading), so the form never opens with an unusable calendarId.
const getDefaultCalendarState = (googleCalendars, outlookCalendars, provider, preferred) => {
  if (preferred) {
    const list = preferred.provider === "outlook" ? outlookCalendars : googleCalendars;
    if (list.some((calendar) => calendar.id === preferred.calendarId)) {
      return { provider: preferred.provider, calendarId: preferred.calendarId };
    }
  }

  const primary = provider === "outlook" ? outlookCalendars : googleCalendars;
  const fallback = provider === "outlook" ? googleCalendars : outlookCalendars;
  const list = primary.length ? primary : fallback;
  const resolvedProvider = primary.length ? provider : provider === "outlook" ? "google" : "outlook";

  return { provider: resolvedProvider, calendarId: getDefaultCalendarId(list) };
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

const SheetContent = ({
  selectedDate,
  initialRange,
  provider,
  preferredCalendar,
  googleCalendars,
  outlookCalendars,
  googleAllCalendars,
  outlookAllCalendars,
  googleEmail,
  outlookEmail,
  confirmedEventList,
  cancelledEventList,
  contacts,
  onClose,
  onCreated,
}) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const dragControls = useDragControls();

  const [form, dispatch] = useReducer(formReducer, undefined, () =>
    createInitialForm({
      selectedDate,
      initialRange,
      ...getDefaultCalendarState(googleCalendars, outlookCalendars, provider, preferredCalendar),
    }),
  );
  const initialSnapshot = useRef(JSON.stringify(form));
  const [stack, setStack] = useState([{ name: "main" }]);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);
  const [isConfirmCreateOpen, setIsConfirmCreateOpen] = useState(false);

  // The sheet underneath is the last page that isn't an overlay; every
  // overlay page above it gets a sheet of its own, stacked in order.
  const overlayDepth = stack.length - 1 - stack.findLastIndex((entry) => !OVERLAY_VIEWS.has(entry.name));
  const baseIndex = stack.length - 1 - overlayDepth;
  const baseView = stack[baseIndex];
  const isOverlayOpen = overlayDepth > 0;
  const isDirty = JSON.stringify(form) !== initialSnapshot.current;
  const formError = getFormError(form);

  const { submit, isSubmitting, submitError } = useCreateEventSubmit({
    form,
    outlookAllCalendars,
    onCreated: (event, result) => onCreated(event, form, result),
  });

  const agenda = useDayAgenda({ confirmedEventList, cancelledEventList, form });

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
    if (!formError && !isSubmitting && stack.length === 1) setIsConfirmCreateOpen(true);
  };

  // Capture phase + stopPropagation so Escape backs out of the sheet without
  // also reaching handlers underneath it — same approach as
  // EventDetailOverlay's identical listener.
  const escapeHandlerRef = useRef();
  escapeHandlerRef.current = () => {
    // A date popover handles its own Escape.
    if (document.querySelector("[data-anchored-popover]")) return;
    if (isConfirmCreateOpen) return setIsConfirmCreateOpen(false);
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
      googleAllCalendars,
      outlookAllCalendars,
      googleEmail,
      outlookEmail,
      agenda,
      contacts,
      formError,
      submit,
      isSubmitting,
      submitError,
      isConfirmCreateOpen,
      setIsConfirmCreateOpen,
    }),
    // go/back/requestClose only close over stable setters and `isDirty`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      form,
      t,
      language,
      timeFormat,
      googleAllCalendars,
      outlookAllCalendars,
      googleEmail,
      outlookEmail,
      agenda,
      contacts,
      formError,
      isSubmitting,
      submitError,
      isDirty,
      isConfirmCreateOpen,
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
        aria-label={t("createEvent")}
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
          if (info.offset.y > DISMISS_DRAG_PX) requestClose();
        }}
        className="absolute inset-x-[13px] bottom-[13px] top-5 z-30 flex flex-col rounded-[22px] bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:bg-slate-900 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)] dark:ring-1 dark:ring-white/10"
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
        title={t("discardEventTitle")}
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
// starts from fresh defaults.
const CreateEventSheet = ({ isOpen, onClose, ...contentProps }) =>
  createPortal(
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
          <SheetContent {...contentProps} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );

export default CreateEventSheet;
