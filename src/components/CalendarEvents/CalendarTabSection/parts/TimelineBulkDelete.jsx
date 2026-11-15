import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";
import { useSelector } from "react-redux";

import AlertCircleIcon from "../../../../assets/icons/AlertCircleIcon";
import CloseSolidIcon from "../../../../assets/icons/CloseSolidIcon";
import RepeatIcon from "../../../../assets/icons/RepeatIcon";
import SparkleIcon from "../../../../assets/icons/SparkleIcon";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import TrashIcon from "../../../../assets/icons/TrashIcon";
import { getEventLeftBorderColorClass } from "../../../../color";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import AlertOverlay from "../../../common/AlertOverlay";
import DeleteScopeAlertBody from "../CalendarEventCard/EventCardDetail/parts/DeleteScopeAlertBody";
import { showAppToast } from "../../../CreateEvent/createEventEvents";
import { fill } from "../../../CreateEvent/repeatLabels";
import { deleteSelectedEvents } from "./deleteSelectedEvents";
import { getSelectionKey } from "./useEventSelection";
import { noBreak } from "./TimelineCluster";

// Floating at the bottom of the panel while events are selected: how many,
// and the mouse route to what Delete/Backspace does.
export const SelectionBar = ({ count, onDelete, onAsk, onClear }) => {
  const { t } = useTranslation();

  return createPortal(
    <AnimatePresence>
      {count > 0 && (
        <div className="pointer-events-none absolute inset-x-3 bottom-4 z-30 flex justify-center">
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-gray-900/90 py-1.5 pl-3.5 pr-1.5 text-[13px] font-medium text-white shadow-lg backdrop-blur dark:bg-slate-100/95 dark:text-slate-900"
          >
            <span className="truncate">
              {fill(t("selectedEventsCount"), { n: count })}
            </span>
            <span className="mx-1.5 h-3.5 w-px shrink-0 bg-white/25 dark:bg-slate-900/20" />
            {onAsk && (
              <button
                type="button"
                onClick={onAsk}
                title={t("askAboutSelectionHint")}
                className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-blue-200 hover:bg-white/20 dark:bg-slate-900/10 dark:text-blue-700 dark:hover:bg-slate-900/20"
              >
                <SparkleIcon width={13} height={13} />
                {t("askShort")}
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              title={t("deleteSelectedEventsHint")}
              className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-rose-300 hover:bg-white/10 dark:text-rose-600 dark:hover:bg-slate-900/10"
            >
              <TrashIcon width={13} height={13} />
              {t("delete")}
            </button>
            <button
              type="button"
              aria-label={t("clearSelection")}
              title={t("clearSelection")}
              onClick={onClear}
              className="shrink-0 rounded-full p-1 opacity-70 hover:bg-white/10 hover:opacity-100 dark:hover:bg-slate-900/10"
            >
              <CloseSolidIcon width={14} height={14} />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};

// What happens to a recurring event's series, per delete scope.
const getScopeTag = (scope, dateLabel, t) =>
  ({
    this_event: t("thisOccurrenceOnly"),
    this_and_following_events: fill(t("fromDateOnward"), { date: dateLabel }),
    all_events: t("wholeSeries"),
  })[scope];

// A short message about the selection (see useEventSelection's `notice`), in
// the same spot as the selection bar — just above it while that's showing.
export const SelectionNotice = ({ notice, isRaised }) => {
  const { t } = useTranslation();

  return createPortal(
    <AnimatePresence>
      {notice && (
        <div
          className={`pointer-events-none absolute inset-x-3 z-30 flex justify-center transition-[bottom] ${
            isRaised ? "bottom-16" : "bottom-4"
          }`}
        >
          <motion.div
            key={notice.id}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className="flex max-w-full items-center gap-2 rounded-2xl bg-gray-900/90 py-2 pl-3 pr-4 text-[13px] font-medium leading-snug text-white shadow-lg backdrop-blur dark:bg-slate-100/95 dark:text-slate-900"
          >
            <AlertCircleIcon width={16} height={16} className="shrink-0 text-amber-300 dark:text-amber-600" />
            <span>{t(notice.key)}</span>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};

const SelectedEventRow = ({ event, scopeTag }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const time = event.start?.dateTime
    ? `${noBreak(formatEventDateTime(event.start.dateTime, timeFormat).time)} – ${noBreak(
        formatEventDateTime(event.end?.dateTime, timeFormat).time,
      )}`
    : t("allDay");

  return (
    <li
      className={`rounded-lg border border-l-4 border-gray-200 bg-gray-50 px-2.5 py-1.5 text-left dark:border-slate-700 dark:bg-slate-900/60 ${getEventLeftBorderColorClass(event.color, false)}`}
    >
      <span className="block truncate text-xs font-medium text-gray-900 dark:text-slate-50">
        {event.summary || t("noTitle")}
      </span>
      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
        <span className="truncate">{time}</span>
        {event.recurringEventId && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800 dark:bg-amber-400/20 dark:text-amber-200">
            <RepeatIcon width={9} height={9} />
            {scopeTag}
          </span>
        )}
      </span>
    </li>
  );
};

// Confirms deleting the selection. When any of it is recurring, the same
// scopes as for a single event (this occurrence / this and following / all)
// apply to every recurring event picked — this occurrence unless changed; the
// list tags each one with what its series will lose.
export const BulkDeleteAlert = ({
  events,
  isOpen,
  setIsOpen,
  dateLabel,
  onDeleted,
}) => {
  const { t } = useTranslation();
  const year = useSelector((state) => state.calendar.year);
  const month = useSelector((state) => state.calendar.month);
  const [isDeleting, setIsDeleting] = useState(false);
  const [scope, setScope] = useState("this_event");
  const count = events.length;
  const recurringEvents = events.filter((event) => event.recurringEventId);
  const hasRecurring = recurringEvents.length > 0;
  // Outlook series aren't offered "All events" (as for a single event), so
  // it's left out as soon as one of them is in the selection.
  const scopeProvider = recurringEvents.some((event) => event.provider === "outlook")
    ? "outlook"
    : "google";

  useEffect(() => {
    if (isOpen) setScope("this_event");
  }, [isOpen]);

  const close = (open) => {
    if (!isDeleting) setIsOpen(open);
  };

  const confirm = () => {
    if (isDeleting) return;
    setIsDeleting(true);
    deleteSelectedEvents(events, { scope, year, month })
      .then(({ failed }) => {
        if (failed.length) showAppToast(fill(t("deleteEventsFailed"), { n: failed.length }), "error");
      })
      .finally(() => {
        setIsDeleting(false);
        setIsOpen(false);
        onDeleted();
      });
  };

  return (
    <AlertOverlay
      isAlertOverlayOpen={isOpen && count > 0}
      setIsAlertOverlayOpen={close}
      width="w-[320px]"
      title={count === 1 ? t("deleteEvent") : fill(t("deleteSelectedEventsTitle"), { n: count })}
      description={t("deleteSelectedEventsDescription")}
      icon={<TrashIcon width={20} height={20} className="text-red-500" />}
      body={
        <>
          <ul
            className={`space-y-1.5 overflow-y-auto ${hasRecurring ? "max-h-32" : "max-h-48"}`}
          >
            {events.map((event) => (
              <SelectedEventRow
                key={getSelectionKey(event)}
                event={event}
                scopeTag={getScopeTag(scope, dateLabel, t)}
              />
            ))}
          </ul>
          {hasRecurring && (
            <div className="space-y-2 pt-1">
              <p className="flex items-center gap-1.5 text-left text-xs font-medium text-gray-700 dark:text-slate-200">
                <RepeatIcon width={12} height={12} className="shrink-0" />
                {t("recurringScopeHeading")}
              </p>
              <DeleteScopeAlertBody
                handleChange={setScope}
                radioButtonValue={scope}
                provider={scopeProvider}
              />
            </div>
          )}
        </>
      }
      footerAction={
        <div className="flex gap-2 p-3">
          <button
            type="button"
            onClick={() => close(false)}
            className="w-full rounded-xl border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            autoFocus
            onClick={confirm}
            className="relative flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:border-red-400 hover:bg-red-400 dark:border-red-600 dark:bg-red-600 dark:hover:border-red-500 dark:hover:bg-red-500"
          >
            {isDeleting ? (
              <SpinnerIcon width={14} height={14} className="text-white" />
            ) : (
              <TrashIcon width={14} height={14} />
            )}
            <span>{t("delete")}</span>
          </button>
        </div>
      }
    />
  );
};
