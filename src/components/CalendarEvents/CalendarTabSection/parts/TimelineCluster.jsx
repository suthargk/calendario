import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import CloseSolidIcon from "../../../../assets/icons/CloseSolidIcon";
import AttendeeOutlineIcon from "../../../../assets/icons/AttendeeOutlineIcon";
import NextChevron from "../../../../assets/icons/NextChevron";
import {
  bgLinearGradientColor,
  borderColor,
  getEventLeftBorderColorClass,
  HeadingTextColor,
  textColor,
} from "../../../../color";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import { POPUP_CARD_CLASS } from "../CalendarEventCard/parts/PopupParts";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";
import { COLUMN_GAP } from "./timelineLayout";

const PRESS = { scale: 0.97 };

// Non-breaking spaces inside each time, so in a narrow column the range can
// only wrap at the dash ("09:15 PM –" / "09:45 PM") rather than splitting a
// time across lines.
const noBreak = (time) => time.replace(/ /g, "\u00a0");

const formatRange = (event, timeFormat) =>
  `${noBreak(formatEventDateTime(event.start.dateTime, timeFormat).time)} – ${noBreak(
    formatEventDateTime(event.end?.dateTime, timeFormat).time,
  )}`;

const isOngoing = (event, now) =>
  now > new Date(event.start.dateTime) && now < new Date(event.end?.dateTime);

// Same rule as the full-size card: an event that's over fades out.
const isFinished = (event, now) => now >= new Date(event.end?.dateTime);
const FADED = "opacity-50";

// Column geometry: equal widths across the block, COLUMN_GAP between them.
const getColumnStyle = (cell, columns, height, top) => {
  const gaps = (columns - 1) * COLUMN_GAP;
  const width = `calc((100% - ${gaps}px) / ${columns})`;

  return {
    top,
    height,
    width,
    left: `calc(${width} * ${cell.column} + ${cell.column * COLUMN_GAP}px)`,
  };
};

const cellClassName =
  "absolute overflow-hidden rounded-xl border border-l-4 p-1.5 text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500";

const ClusterEventCell = ({ event, now, style, cellRef, onClick }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const { color, summary, provider } = event;

  return (
    <motion.button whileTap={PRESS}
      type="button"
      ref={cellRef}
      style={style}
      onClick={onClick}
      className={`${cellClassName} flex flex-col justify-start bg-gradient-to-b ${bgLinearGradientColor[color]} ${borderColor[color].light} ${getEventLeftBorderColorClass(color, isOngoing(event, now))} dark:from-slate-800 dark:to-slate-800 dark:border-slate-700 transition-opacity duration-300 ${isFinished(event, now) ? FADED : ""}`}
    >
      <ProviderIcon provider={provider} />
      <h3
        title={summary}
        className={`mt-1 line-clamp-2 break-words text-xs font-medium leading-4 ${HeadingTextColor[color]} dark:text-slate-50`}
      >
        {summary || t("noTitle")}
      </h3>
      <p
        className={`mt-0.5 text-[11px] leading-[14px] opacity-75 ${textColor[color].darkest} dark:text-slate-400 dark:opacity-100`}
      >
        {formatRange(event, timeFormat)}
      </p>
    </motion.button>
  );
};

const MoreEventsCell = ({ cell, now, style, onClick }) => {
  const { t } = useTranslation();

  return (
    <motion.button whileTap={PRESS}
      type="button"
      style={style}
      onClick={onClick}
      className={`${cellClassName} flex flex-col items-center justify-center gap-1 border-dashed border-gray-300 bg-gray-50 text-center transition-opacity duration-300 dark:border-slate-600 dark:bg-slate-900/60 ${
        cell.moreEvents.every((event) => isFinished(event, now)) ? FADED : ""
      }`}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-700 dark:bg-slate-700 dark:text-slate-100">
        +{cell.moreCount}
      </span>
      <span className="text-[11px] font-medium leading-tight text-gray-600 dark:text-slate-300">
        {t("moreEvents")}
      </span>
    </motion.button>
  );
};

// A group of events that overlap in time, drawn side by side inside one block
// that spans their combined time range. Descending order mirrors the block, so
// a cell's offset is measured from the block's other end.
export const TimelineCluster = ({
  cluster,
  layout,
  top,
  left,
  right,
  isSortByAsc,
  now,
  eventRefs,
  onOpenEvent,
  onOpenList,
}) => {
  const blockHeight = layout.height + layout.tail;

  return (
    <div
      style={{ top, left, right, height: blockHeight }}
      className="absolute"
    >
      {layout.cells.map((cell) => {
        const cellTop = isSortByAsc
          ? cell.top
          : blockHeight - cell.top - cell.height;
        const style = getColumnStyle(cell, layout.columns, cell.height, cellTop);

        if (cell.moreCount) {
          return (
            <MoreEventsCell
              key={cell.key}
              cell={cell}
              now={now}
              style={style}
              onClick={() => onOpenList(cluster.id)}
            />
          );
        }

        return (
          <ClusterEventCell
            key={cell.key}
            event={cell.event}
            now={now}
            style={style}
            cellRef={(element) => {
              if (element) {
                eventRefs.current[cell.event.id] = element;
              } else {
                delete eventRefs.current[cell.event.id];
              }
            }}
            onClick={() => onOpenEvent(cluster.id, cell.event.id)}
          />
        );
      })}
    </div>
  );
};

const ListRow = ({ index, event, onClick }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const { color, summary, provider } = event;

  return (
    <motion.button whileTap={PRESS}
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl border border-l-4 border-gray-200 bg-gray-50 p-3 text-left transition-colors hover:bg-gray-100 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:bg-slate-900 ${getEventLeftBorderColorClass(color, false)}`}
    >
      <span className="w-3 shrink-0 text-center text-[11px] text-gray-500 dark:text-slate-400">
        {index + 1}
      </span>
      <ProviderIcon provider={provider} size={16} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-xs font-medium leading-snug text-gray-900 dark:text-slate-50">
          {summary || t("noTitle")}
        </span>
        <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-slate-400">
          {formatRange(event, timeFormat)}
        </span>
      </span>
      <NextChevron className="h-2.5 w-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
    </motion.button>
  );
};

// Last card of an event's popup: the way back to the rest of its group.
const OverlapLinkCard = ({ label, onClick }) => {
  const { t } = useTranslation();

  return (
    <motion.button whileTap={PRESS}
      type="button"
      onClick={onClick}
      className={`${POPUP_CARD_CLASS} flex w-[calc(100%+1rem)] items-center gap-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-slate-600/60`}
    >
      <AttendeeOutlineIcon
        width={20}
        height={20}
        className="shrink-0 text-gray-500 dark:text-slate-300"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-gray-900 dark:text-slate-50">
          {label}
        </span>
        <span className="block text-xs font-light text-gray-500 dark:text-slate-400">
          {t("viewAllEventsAtThisTime")}
        </span>
      </span>
      <NextChevron className="h-2.5 w-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
    </motion.button>
  );
};

// Sliding between the list and one event's popup: entering from the side you
// navigated towards, the old view leaving the other way.
const viewVariants = {
  enter: (direction) => ({ opacity: 0, x: direction * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (direction) => ({ opacity: 0, x: direction * -28 }),
};
const VIEW_TRANSITION = { duration: 0.18, ease: "easeOut" };

// The list of everything in a cluster — and, once one is picked, that event's
// full card (the columns are too narrow to expand in place).
export const ClusterOverlay = ({
  events,
  openEventId,
  onSelectEvent,
  onShowList,
  onClose,
  renderDetail,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const isOpen = events.length > 0;

  // The parent empties `events` the moment it closes; keep showing the last
  // content so the exit animation has something to animate.
  const lastShown = useRef({ events, openEventId });
  if (isOpen) lastShown.current = { events, openEventId };
  const shown = lastShown.current;

  const selected = shown.events.find((event) => event.id === shown.openEventId);
  const direction = selected ? 1 : -1;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const rangeStart = shown.events[0]?.start.dateTime;
  const rangeEnd = shown.events.reduce(
    (latest, event) =>
      new Date(event.end?.dateTime) > new Date(latest) ? event.end.dateTime : latest,
    shown.events[0]?.end?.dateTime,
  );

  const overlapCountLabel = t("overlappingEventsTitle").replace(
    "{n}",
    shown.events.length,
  );

  const closeButton = (className) => (
    <button
      type="button"
      aria-label={t("close")}
      onClick={onClose}
      className={`rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-300 ${className}`}
    >
      <CloseSolidIcon width={16} height={16} />
    </button>
  );

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90%] w-[340px] flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
          >
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={selected ? selected.id : "list"}
                custom={direction}
                variants={viewVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={VIEW_TRANSITION}
                className="flex min-h-0 flex-1 flex-col"
              >
                {selected ? (
                  <>
                    {closeButton("absolute right-3 top-3 z-10")}
                    <div className="min-h-0 flex-1 overflow-y-auto p-6">
                      {renderDetail(
                        selected,
                        <OverlapLinkCard
                          label={overlapCountLabel}
                          onClick={onShowList}
                        />,
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 border-b border-gray-200 p-4 dark:border-slate-700">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-50">
                          {overlapCountLabel}
                        </h3>
                        <p className="mt-0.5 text-xs text-gray-700 dark:text-slate-300">
                          {formatEventDateTime(rangeStart, timeFormat).time} –{" "}
                          {formatEventDateTime(rangeEnd, timeFormat).time}
                        </p>
                        <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
                          {t("overlappingEventsSubtitle")}
                        </p>
                      </div>
                      {closeButton("shrink-0")}
                    </div>
                    <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-4">
                      {shown.events.map((event, index) => (
                        <ListRow
                          key={event.id}
                          index={index}
                          event={event}
                          onClick={() => onSelectEvent(event.id)}
                        />
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};
