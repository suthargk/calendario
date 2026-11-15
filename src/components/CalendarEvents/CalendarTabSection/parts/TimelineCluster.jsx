import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion, useDragControls } from "framer-motion";

import CheckedIcon from "../../../../assets/icons/CheckedIcon";
import CloseSolidIcon from "../../../../assets/icons/CloseSolidIcon";
import NextChevron from "../../../../assets/icons/NextChevron";
import VideoCameraIcon from "../../../../assets/icons/VideoCameraIcon";
import useCalendarInfo, { getCalendarDisplayName } from "../../../../hooks/useCalendarInfo";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import BackButton from "../../../common/BackButton";
import useAccentClasses from "../../../common/useAccentClasses";
import { fill } from "../../../CreateEvent/repeatLabels";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";
import { HATCH_CLASS, isJoinable, useEventLook } from "./timelineEventLook";
import { COLUMN_GAP } from "./timelineLayout";
import { pointMenuHandler } from "../CalendarEventCard/EventCardDetail/parts/eventMenuRequest";
import { getSelectableClickHandlers } from "./useEventSelection";

const PRESS = { scale: 0.97 };

// Non-breaking spaces inside each time, so in a narrow column the range can
// only wrap at the dash ("09:15 PM –" / "09:45 PM") rather than splitting a
// time across lines.
export const noBreak = (time) => time.replace(/ /g, "\u00a0");

const formatRange = (event, timeFormat) =>
  `${noBreak(formatEventDateTime(event.start.dateTime, timeFormat).time)} – ${noBreak(
    formatEventDateTime(event.end?.dateTime, timeFormat).time,
  )}`;

// Same rule as the full-size card: an event that's over fades out.
const isFinished = (event, now) => now >= new Date(event.end?.dateTime);
const FADED = "opacity-50";

// Column geometry: equal widths across the block, COLUMN_GAP between them; a
// cell spanning several columns covers the gaps between them too.
const getColumnStyle = (cell, columns, height, top) => {
  const gaps = (columns - 1) * COLUMN_GAP;
  const column = `((100% - ${gaps}px) / ${columns})`;

  return {
    top,
    height,
    width: `calc(${column} * ${cell.span} + ${(cell.span - 1) * COLUMN_GAP}px)`,
    left: `calc(${column} * ${cell.column} + ${cell.column * COLUMN_GAP}px)`,
  };
};

// Below these heights (px) a cell drops to a single line (title and start
// time side by side), then to a one-line title over the time range.
const ONE_LINE_PX = 34;
const TWO_LINE_PX = 52;

const cellClassName =
  "absolute overflow-hidden border border-l-4 text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500";

// How long the pointer rests on a clipped cell before its full version shows.
const PREVIEW_DELAY_MS = 250;
// How long a click on an editable event waits for a second one: a double
// click edits the event instead of opening its popup.
const DOUBLE_CLICK_MS = 250;

// Whether any of the cell's text is cut off (truncated, line-clamped, or
// spilling past the cell's own bottom edge). Cells that leave part of the
// time out altogether count as tight too (`data-drops-info`, see getCellText).
const isClipped = (element) =>
  [element, ...element.querySelectorAll("h3, p, span")].some(
    (node) =>
      node.scrollHeight > node.clientHeight + 1 ||
      node.scrollWidth > node.clientWidth + 1,
  );

// Width of a cell's own chrome: its padding and borders (the left one is the
// thick color edge), and the room the Join button takes when it's there.
const CELL_CHROME_PX = 17;
const JOIN_ROOM_PX = 44;
const TITLE_LINE_PX = 16;
const TIME_LINE_PX = 16;

let measureContext = null;
// How wide `text` is in the cells' time style (11px Inter).
const measureTime = (text) => {
  if (!measureContext) measureContext = document.createElement("canvas").getContext("2d");
  measureContext.font = "400 11px Inter, ui-sans-serif, system-ui, sans-serif";
  return measureContext.measureText(text).width;
};

// What a cell of this size can show without cutting anything mid-way: the
// time as its full range (on one line, or — in a tall enough cell — wrapped
// at the dash onto two), just the start, or not at all (`time`), how many
// lines the title gets, and whether there's room for the provider icon.
// Whatever is left out shows in the hover preview. `width` is null until the
// timeline has been measured; the cell is then taken to be roomy.
const getCellText = ({ height, width, isShared, hasJoin, range, start }) => {
  const inner = width === null ? Infinity : width - CELL_CHROME_PX - (hasJoin ? JOIN_ROOM_PX : 0);
  const fits = (text, spare = 0) => measureTime(text) + spare <= inner;
  const isOneLine = height < ONE_LINE_PX;
  const isTwoLine = !isOneLine && height < TWO_LINE_PX;

  if (isOneLine) {
    // The title keeps at least a few characters beside the time.
    return { isOneLine, time: fits(start, 36) ? "start" : "none", titleLines: 1, showIcon: false };
  }

  // Room left for the title once the time has its lines (padding: 10px).
  const titleRoom = (timeLines) => height - 10 - timeLines * TIME_LINE_PX;
  let time = "none";
  if (fits(range) && !(isTwoLine && isShared)) time = "range";
  else if (!isTwoLine && fits(start) && titleRoom(2) >= TITLE_LINE_PX) time = "wrapped";
  else if (fits(start)) time = "start";

  const timeLines = { none: 0, wrapped: 2 }[time] ?? 1;
  const titleLines = isTwoLine
    ? 1
    : Math.min(Math.max(Math.floor(titleRoom(timeLines) / TITLE_LINE_PX), 1), 3);

  return { isOneLine, isTwoLine, time, titleLines, showIcon: !isShared && inner >= 90 };
};

const LINE_CLAMP = { 1: "truncate", 2: "line-clamp-2", 3: "line-clamp-3" };

// The full version of a cell that's too tight for its text, drawn over it
// while hovered: the whole title and time range, at least as tall as the
// cell and — when the cell is a narrow column — as wide as the whole block.
// It lets the pointer through, so the cell underneath still takes the click
// and moving onto a neighbour hovers that one instead.
const CellPreview = ({ event, now, style }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const look = useEventLook(event, now);
  const { summary, provider } = event;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12, ease: "easeOut" }}
      style={{ ...look.style, ...style }}
      className={`pointer-events-none absolute z-30 flex flex-col overflow-hidden rounded-lg border border-l-4 px-1.5 py-1 shadow-lg ${look.className} [[data-dragging]_&]:hidden`}
    >
      {look.isHatched && <span className={HATCH_CLASS} />}
      <span className="relative flex min-w-0 items-start gap-1">
        <span className="mt-px">
          <ProviderIcon provider={provider} />
        </span>
        <span className={`min-w-0 ${look.titleClassName}`}>
          {summary || t("noTitle")}
        </span>
      </span>
      <span className={`relative mt-0.5 ${look.timeClassName}`}>
        {formatRange(event, timeFormat)}
      </span>
    </motion.div>
  );
};

// Marks an event picked for deleting together (see useEventSelection).
export const SELECTED_CLASS =
  "ring-2 ring-blue-500 ring-offset-1 ring-offset-white dark:ring-blue-400 dark:ring-offset-slate-900";

export const SelectedBadge = ({ className = "right-0.5 top-0.5" }) => (
  <span className={`pointer-events-none absolute ${className} z-[2] flex h-3.5 w-3.5 items-center justify-center rounded-full bg-blue-500 text-white shadow dark:bg-blue-400 dark:text-slate-900`}>
    <CheckedIcon width={12} height={12} />
  </span>
);

// The strip along a movable cell's end edge (the bottom, or the top when the
// day is drawn reversed): dragging it changes when the event ends (see
// useDragToMove).
const ResizeHandle = ({ isSortByAsc }) => (
  <span
    data-resize-handle
    aria-hidden="true"
    className={`absolute inset-x-0 z-[1] flex h-2 cursor-ns-resize justify-center ${
      isSortByAsc ? "bottom-0 items-end pb-0.5" : "top-0 items-start pt-0.5"
    }`}
  >
    <span className="h-0.5 w-5 rounded-full bg-current opacity-0 transition-opacity group-hover:opacity-40" />
  </span>
);

// `isNarrow`: the cell shares the width with other columns, so it leaves out
// the provider icon and, when short, the end time. `width`: its width in px
// (null until measured), which decides how much of the time fits (see
// getCellText). `isMovable`: it can be
// dragged to another time, or resized from its end edge. `isSelected`: it's
// picked for deleting together (Cmd/Ctrl-click toggles it, `onToggleSelect`).
// `hasJoin`: a Join button sits over its top-right corner, so the text keeps
// clear of it.
const ClusterEventCell = ({
  event,
  now,
  style,
  width,
  isNarrow,
  isMovable,
  isSelected,
  isSortByAsc,
  hasJoin,
  cellRef,
  onClick,
  onToggleSelect,
  onMenu,
  onPointerMove,
  onPointerLeave,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const look = useEventLook(event, now);
  const { summary, provider } = event;
  const title = summary || t("noTitle");
  const startTime = noBreak(formatEventDateTime(event.start.dateTime, timeFormat).time);
  const range = formatRange(event, timeFormat);
  const text = getCellText({
    height: style.height,
    width,
    isShared: isNarrow,
    hasJoin,
    range,
    start: startTime,
  });
  const { isOneLine, isTwoLine } = text;
  const timeText = { range, wrapped: range, start: startTime, none: null }[text.time];

  const { timeClassName, titleClassName } = look;

  return (
    <motion.button whileTap={PRESS}
      type="button"
      ref={cellRef}
      style={{ ...look.style, ...style }}
      data-event-id={event.id}
      data-move-id={isMovable ? event.id : undefined}
      data-drops-info={(text.time !== "range" && text.time !== "wrapped") || undefined}
      aria-pressed={isSelected || undefined}
      {...getSelectableClickHandlers(onToggleSelect, onClick, onMenu)}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`${cellClassName} group flex scroll-mt-12 scroll-mb-12 ${look.className} ${hasJoin ? "pr-12" : ""} transition-opacity duration-300 ${isFinished(event, now) && !isSelected ? FADED : ""} ${isSelected ? `z-[1] ${SELECTED_CLASS}` : ""} ${
        isOneLine
          ? "items-center gap-1.5 rounded-md px-1.5"
          : `flex-col justify-start rounded-lg px-1.5 ${isTwoLine ? "py-0.5" : "py-1"}`
      }`}
    >
      {look.isHatched && <span className={HATCH_CLASS} />}
      {isOneLine ? (
        <>
          <span className={`relative min-w-0 truncate ${titleClassName}`}>{title}</span>
          {timeText && <span className={`relative shrink-0 ${timeClassName}`}>{timeText}</span>}
        </>
      ) : (
        <>
          <span className="relative flex min-w-0 items-start gap-1">
            {text.showIcon && (
              <span className="mt-px">
                <ProviderIcon provider={provider} />
              </span>
            )}
            <h3
              className={`min-w-0 ${LINE_CLAMP[text.titleLines]} ${titleClassName}`}
            >
              {title}
            </h3>
          </span>
          {/* One line — or two, broken at the dash, when there's height to spare. */}
          {timeText && (
            <p
              className={`relative ${text.time === "wrapped" ? "" : "truncate whitespace-nowrap"} ${
                isTwoLine ? "" : "mt-0.5"
              } ${timeClassName}`}
            >
              {timeText}
            </p>
          )}
        </>
      )}
      {look.responseLabelKey && (
        <span className="sr-only">, {t(look.responseLabelKey)}</span>
      )}
      {isSelected && !isOneLine && <SelectedBadge />}
      {isMovable && <ResizeHandle isSortByAsc={isSortByAsc} />}
    </motion.button>
  );
};

// The Join button of a meeting that's on now or about to start, in the bottom
// right corner of its cell, or centered on a one-line cell. A sibling of the
// cell rather than inside it: a link can't sit inside a button.
const JOIN_CHIP_PX = 18;
const JoinChip = ({ event, cellStyle }) => {
  const { t } = useTranslation();
  const top =
    cellStyle.height < ONE_LINE_PX
      ? cellStyle.top + Math.max((cellStyle.height - JOIN_CHIP_PX) / 2, 0)
      : cellStyle.top + cellStyle.height - JOIN_CHIP_PX - 4;

  return (
    <a
      href={event.hangoutLink}
      target="_blank"
      rel="noreferrer"
      title={`${t("join")} · ${event.summary || t("noTitle")}`}
      style={{
        top,
        height: JOIN_CHIP_PX,
        left: `calc(${cellStyle.left} + ${cellStyle.width} - 3px)`,
      }}
      className="absolute z-[11] inline-flex -translate-x-full items-center gap-0.5 rounded-full bg-black px-1.5 text-[10px] font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white [[data-dragging]_&]:hidden"
    >
      <VideoCameraIcon width={12} height={12} />
      {t("join")}
    </a>
  );
};

const MoreEventsCell = ({ cell, now, style, onClick }) => {
  const { t } = useTranslation();

  return (
    <motion.button whileTap={PRESS}
      type="button"
      style={style}
      onClick={onClick}
      className={`${cellClassName} flex items-center justify-center gap-1 rounded-lg border-dashed border-gray-300 bg-gray-50 text-center transition-opacity duration-300 dark:border-slate-600 dark:bg-slate-900/60 ${
        cell.moreEvents.every((event) => isFinished(event, now)) ? FADED : ""
      }`}
    >
      <span className="text-xs font-semibold text-gray-700 dark:text-slate-100">
        +{cell.moreCount}
      </span>
      {style.height >= TWO_LINE_PX && (
        <span className="truncate text-[11px] font-medium leading-tight text-gray-600 dark:text-slate-300">
          {t("moreEvents")}
        </span>
      )}
    </motion.button>
  );
};

// A group of events that overlap in time (or a lone event: a group of one),
// drawn side by side inside one block that spans their combined time range.
// Descending order mirrors the block, so a cell's offset is measured from the
// block's other end.
export const TimelineCluster = ({
  cluster,
  layout,
  top,
  left,
  right,
  laneWidth,
  isSortByAsc,
  now,
  eventRefs,
  isMovable,
  isSelected,
  onToggleSelect,
  onOpenEvent,
  onOpenList,
  onEventMenu,
  canEdit,
  onEditEvent,
}) => {
  const blockHeight = layout.height;
  // The popup a first click on an editable event is waiting to open.
  const openTimer = useRef(0);
  useEffect(() => () => clearTimeout(openTimer.current), []);

  // A click opens the event's popup; a double click on one that can be
  // edited opens it in the edit sheet instead. So there, a first click waits
  // a moment for a second — anything else (and a keyboard "click", detail 0)
  // opens straight away.
  const clickEvent = (event, e) => {
    const open = () => onOpenEvent(cluster.id, event.id);
    if (!canEdit(event) || e.detail === 0) {
      open();
    } else if (e.detail === 1) {
      clearTimeout(openTimer.current);
      openTimer.current = setTimeout(open, DOUBLE_CLICK_MS);
    } else if (e.detail === 2) {
      clearTimeout(openTimer.current);
      onEditEvent(event);
    }
  };
  // The cell whose full version is showing (see CellPreview).
  const [previewKey, setPreviewKey] = useState(null);
  const previewTimer = useRef(0);
  // The cell the pointer is resting on, once its preview timer has started.
  const hoveredKey = useRef(null);

  useEffect(() => () => clearTimeout(previewTimer.current), []);

  // Started from the first pointer move over the cell, not pointerenter:
  // when the popup closes with the pointer resting on a cell, the browser
  // moves the pointer onto it without a fresh enter.
  const showPreviewSoon = (cell) => (e) => {
    // Mouse only: on touch, the tap opens the popup straight away.
    if (e.pointerType !== "mouse" || hoveredKey.current === cell.key) return;
    hoveredKey.current = cell.key;
    const element = e.currentTarget;
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => {
      if (element.dataset.dropsInfo || isClipped(element)) {
        setPreviewKey(cell.key);
      }
    }, PREVIEW_DELAY_MS);
  };
  const hidePreview = () => {
    clearTimeout(previewTimer.current);
    setPreviewKey(null);
  };
  const leaveCell = () => {
    hoveredKey.current = null;
    hidePreview();
  };

  const getCellStyle = (cell) =>
    getColumnStyle(
      cell,
      layout.columns,
      cell.height,
      isSortByAsc ? cell.top : blockHeight - cell.top - cell.height,
    );
  const previewCell = layout.cells.find(
    (cell) => cell.key === previewKey && !cell.moreCount,
  );
  const previewStyle = previewCell && {
    top: getCellStyle(previewCell).top,
    minHeight: previewCell.height,
    ...(previewCell.span < layout.columns
      ? { left: 0, right: 0 }
      : {
          left: getCellStyle(previewCell).left,
          width: getCellStyle(previewCell).width,
        }),
  };

  return (
    <div
      style={{ top, left, right, height: blockHeight }}
      className="absolute"
    >
      {layout.cells.map((cell) => {
        const style = getCellStyle(cell);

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

        const hasJoin = isJoinable(cell.event, now);

        return (
          <Fragment key={cell.key}>
            <ClusterEventCell
              event={cell.event}
              now={now}
              style={style}
              width={
                laneWidth
                  ? ((laneWidth - (layout.columns - 1) * COLUMN_GAP) / layout.columns) * cell.span +
                    (cell.span - 1) * COLUMN_GAP
                  : null
              }
              isNarrow={cell.span < layout.columns}
              isMovable={isMovable(cell.event)}
              isSelected={isSelected(cell.event)}
              isSortByAsc={isSortByAsc}
              hasJoin={hasJoin}
              cellRef={(element) => {
                if (element) {
                  eventRefs.current[cell.event.id] = element;
                } else {
                  delete eventRefs.current[cell.event.id];
                }
              }}
              onClick={(e) => {
                leaveCell();
                clickEvent(cell.event, e);
              }}
              onToggleSelect={() => {
                leaveCell();
                onToggleSelect(cell.event);
              }}
              onMenu={pointMenuHandler((point) => {
                leaveCell();
                clearTimeout(openTimer.current);
                onEventMenu(cell.event, point);
              })}
              onPointerMove={showPreviewSoon(cell)}
              onPointerLeave={leaveCell}
            />
            {hasJoin && <JoinChip event={cell.event} cellStyle={style} />}
          </Fragment>
        );
      })}
      <AnimatePresence>
        {previewCell && (
          <CellPreview
            key={previewCell.key}
            event={previewCell.event}
            now={now}
            style={previewStyle}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const PROVIDER_CALENDAR_NAMES = {
  google: "Google Calendar",
  outlook: "Outlook Calendar",
  zoom: "Zoom",
};

// One event in the overlapping-events sheet: its calendar's color down the
// edge, the provider's logo, title, time and which calendar it's on.
const ListRow = ({ event, onClick }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const calendar = useCalendarInfo(event.calendarId, event.provider, event.accountId);
  const color = event.calendarColor || calendar?.backgroundColor || "#4285F4";
  const calendarName = calendar ? getCalendarDisplayName(calendar, t) : null;
  const source = [PROVIDER_CALENDAR_NAMES[event.provider] || PROVIDER_CALENDAR_NAMES.google, calendarName]
    .filter(Boolean)
    .join(" · ");

  return (
    <motion.button
      whileTap={PRESS}
      type="button"
      onClick={onClick}
      style={{ borderLeftColor: color }}
      className="flex w-full items-center gap-3 rounded-xl border border-l-4 border-gray-200 bg-white p-2.5 text-left transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-900"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-slate-800">
        <ProviderIcon provider={event.provider} size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-gray-900 dark:text-slate-50">
          {event.summary || t("noTitle")}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-gray-700 dark:text-slate-300">
          {event.start.dateTime ? formatRange(event, timeFormat) : t("allDay")}
        </span>
        <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">{source}</span>
      </span>
      <NextChevron className="h-2.5 w-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
    </motion.button>
  );
};

const StackedCalendarsIcon = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <rect x="2" y="4" width="15" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" opacity="0.55" />
    <path d="M6 2.5v3M13 2.5v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
    <rect x="8" y="9" width="16" height="15" rx="3" fill="currentColor" />
    <path d="M8 13.5h16" stroke="white" strokeOpacity="0.55" strokeWidth="1.4" />
    <path d="M12 7.5v3M20 7.5v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const InfoIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.25" />
    <path d="M12 11v5.5M12 7.75v.01" />
  </svg>
);

// "Tue, Oct 20"
const formatDay = (dateTime) =>
  new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(
    new Date(dateTime),
  );

// How many other events the popup's footer lists before "View all" takes
// over — few enough that the footer never crowds out the event above it.
const OTHER_EVENTS_LIMIT = 2;

// One of the other events at the same time, on a single line: its calendar's
// color, title and time. Picking it opens its own popup in place of this one.
const OtherEventRow = ({ event, onClick }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const calendar = useCalendarInfo(event.calendarId, event.provider, event.accountId);
  const color = event.calendarColor || calendar?.backgroundColor || "#4285F4";
  const calendarName = calendar ? getCalendarDisplayName(calendar, t) : event.calendarName;
  const time = event.start.dateTime ? formatRange(event, timeFormat) : t("allDay");

  return (
    <motion.button
      whileTap={PRESS}
      type="button"
      onClick={onClick}
      title={[event.summary || t("noTitle"), time, calendarName].filter(Boolean).join(" · ")}
      className="flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 dark:border-slate-600/70 dark:bg-slate-700/60 dark:hover:bg-slate-700"
    >
      <span aria-hidden="true" style={{ backgroundColor: color }} className="h-2 w-2 shrink-0 rounded-full" />
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-gray-900 dark:text-slate-50">
        {event.summary || t("noTitle")}
      </span>
      <span className="shrink-0 text-[10px] tabular-nums text-gray-500 dark:text-slate-400">{time}</span>
      <NextChevron className="h-2 w-2 shrink-0 text-gray-400 dark:text-slate-500" />
    </motion.button>
  );
};

// Pinned under the opened event's popup (outside its scrolling body, so it's
// always in view): the other events that share its time, each a tap away,
// and the whole group's list behind "View all".
const OtherEventsFooter = ({ events, totalCount, onSelectEvent, onShowList }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();

  return (
    <section
      aria-labelledby="other-events-heading"
      className="shrink-0 border-t border-gray-200 bg-gray-50 px-4 pb-3 pt-2.5 dark:border-slate-700 dark:bg-slate-900/50"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3
          id="other-events-heading"
          className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-gray-600 dark:text-slate-300"
        >
          <span className="truncate">{t("otherEventsAtThisTime")}</span>
          <span className="shrink-0 rounded-full bg-gray-200 px-1.5 text-[10px] tabular-nums text-gray-700 dark:bg-slate-700 dark:text-slate-200">
            {events.length}
          </span>
        </h3>
        <button
          type="button"
          onClick={onShowList}
          className={`flex shrink-0 items-center gap-1 rounded-md px-1 text-[11px] font-semibold transition-opacity hover:opacity-80 ${accent.text} ${accent.focus}`}
        >
          {fill(t("viewAllCount"), { n: totalCount })}
          <NextChevron className="h-1.5 w-1.5" />
        </button>
      </div>
      <div className="space-y-1">
        {events.slice(0, OTHER_EVENTS_LIMIT).map((event) => (
          <OtherEventRow key={event.id} event={event} onClick={() => onSelectEvent(event.id)} />
        ))}
      </div>
    </section>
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

// A scrolling body between a fixed header and footer.
const ScrollPane = ({ header, footer, bodyClassName = "", scrollRef, children }) => (
  <>
    {header && <div className="shrink-0">{header}</div>}
    <div ref={scrollRef} className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>
      {children}
    </div>
    {footer && <div className="shrink-0">{footer}</div>}
  </>
);

// Below this share of the event's title block still in view, its title
// moves up into the sheet's header.
const TITLE_VISIBLE_RATIO = 0.35;

// One event of a group, inside the sheet: Back and close above its card and
// the other events pinned below. Once the card's own title and time scroll
// out of view, a compact copy of them glides into the header between Back
// and close, and back out when the title returns.
const EventSheetView = ({ event, onBack, closeButton, footer, children }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const scrollRef = useRef(null);
  const [isTitleHidden, setIsTitleHidden] = useState(false);

  useEffect(() => {
    const scroller = scrollRef.current;
    const title = scroller?.querySelector("[data-popup-title]");
    if (!title) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setIsTitleHidden(entry.intersectionRatio < TITLE_VISIBLE_RATIO),
      { root: scroller, threshold: [0, TITLE_VISIBLE_RATIO, 1] },
    );
    observer.observe(title);
    return () => observer.disconnect();
  }, [event.id]);

  return (
    <ScrollPane
      scrollRef={scrollRef}
      bodyClassName="px-6 pb-5 pt-3"
      header={
        <div className="grid h-10 grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-1 px-3 pb-1">
          <BackButton onClick={onBack} className="justify-self-start" />
          <div className="min-w-0 overflow-hidden text-center" aria-hidden={!isTitleHidden}>
            <AnimatePresence initial={false}>
              {isTitleHidden && (
                <motion.div
                  key="title"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  <p className="truncate text-[13px] font-semibold leading-tight text-gray-900 dark:text-slate-50">
                    {event.summary || t("noTitle")}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-gray-500 dark:text-slate-400">
                    {event.start.dateTime ? formatRange(event, timeFormat) : t("allDay")}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className="justify-self-end">{closeButton()}</span>
        </div>
      }
      footer={footer}
    >
      {children}
    </ScrollPane>
  );
};

// Pulled down past this many px, the sheet closes.
const DISMISS_DRAG_PX = 90;

// The list of everything in a cluster — and, once one is picked, that event's
// full card (timeline cells are too small to expand in place). A group opens
// as a bottom sheet: the list, and each event's card in its place, with Back
// (or Escape) returning to the list and the other events a tap away below the
// card. A lone event opens straight to its card, centered, with no list.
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
  const accent = useAccentClasses();
  const dragControls = useDragControls();
  const isOpen = events.length > 0;

  // The parent empties `events` the moment it closes; keep showing the last
  // content so the exit animation has something to animate.
  const lastShown = useRef({ events, openEventId });
  if (isOpen) lastShown.current = { events, openEventId };
  const shown = lastShown.current;

  const selected = shown.events.find((event) => event.id === shown.openEventId);
  const isGroup = shown.events.length > 1;
  const direction = selected ? 1 : -1;

  // Escape steps back the way the user came: from an event of the group to
  // the list, from the list (or a lone event) out.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (selected && isGroup) onShowList();
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, selected, isGroup, onShowList, onClose]);

  const rangeStart = shown.events[0]?.start.dateTime;
  const rangeEnd = shown.events.reduce(
    (latest, event) =>
      new Date(event.end?.dateTime) > new Date(latest) ? event.end.dateTime : latest,
    shown.events[0]?.end?.dateTime,
  );

  const closeButton = (className = "") => (
    <button
      type="button"
      aria-label={t("close")}
      onClick={onClose}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200 ${className}`}
    >
      <CloseSolidIcon width={16} height={16} />
    </button>
  );

  const listView = (
    <ScrollPane
      bodyClassName="px-4 pb-3 pt-1"
      header={
        <div className="flex items-start gap-3 px-4 pb-3 pt-1">
          <span className={`mt-0.5 shrink-0 ${accent.text}`}>
            <StackedCalendarsIcon />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[15px] font-semibold text-gray-900 dark:text-slate-50">
                {t("overlappingEvents")}
              </h3>
              <span className="shrink-0 rounded-full border border-gray-200 bg-gray-50 px-2 py-px text-[11px] text-gray-600 dark:border-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
                {fill(t("eventsCountPill"), { n: shown.events.length })}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-gray-700 dark:text-slate-200">
              {rangeStart &&
                `${formatDay(rangeStart)} · ${formatEventDateTime(rangeStart, timeFormat).time} – ${
                  formatEventDateTime(rangeEnd, timeFormat).time
                }`}
            </p>
            <p className={`mt-0.5 text-[11px] ${accent.text}`}>{t("chooseEventToViewDetails")}</p>
          </div>
          {closeButton("-mr-1")}
        </div>
      }
      footer={
        <p className="mx-4 flex items-center gap-2 border-t border-gray-200 py-3 text-[11px] text-gray-500 dark:border-slate-700 dark:text-slate-400">
          <InfoIcon />
          {t("selectEventToOpenDetails")}
        </p>
      }
    >
      <div className="space-y-2">
        {shown.events.map((event) => (
          <ListRow key={event.id} event={event} onClick={() => onSelectEvent(event.id)} />
        ))}
      </div>
    </ScrollPane>
  );

  const eventView =
    selected &&
    (isGroup ? (
      <EventSheetView
        event={selected}
        onBack={onShowList}
        closeButton={closeButton}
        footer={
          <OtherEventsFooter
            events={shown.events.filter((event) => event.id !== selected.id)}
            totalCount={shown.events.length}
            onSelectEvent={onSelectEvent}
            onShowList={onShowList}
          />
        }
      >
        {renderDetail(selected, null, { isGrouped: true })}
      </EventSheetView>
    ) : (
      <>
        {closeButton("absolute right-3 top-3 z-10")}
        <ScrollPane bodyClassName="p-6">{renderDetail(selected, null)}</ScrollPane>
      </>
    ));

  const views = (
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
        {selected ? eventView : listView}
      </motion.div>
    </AnimatePresence>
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
          className={`absolute inset-0 z-40 flex bg-black/40 ${
            isGroup ? "items-end" : "items-center justify-center"
          }`}
        >
          {isGroup ? (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selected ? selected.summary || t("noTitle") : t("overlappingEvents")}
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
                if (info.offset.y > DISMISS_DRAG_PX) onClose();
              }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[88%] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-gray-200 bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:border-slate-600/70 dark:bg-slate-800 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)]"
            >
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center"
              >
                <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
              </div>
              {views}
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[90%] w-[340px] flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
            >
              {views}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};
