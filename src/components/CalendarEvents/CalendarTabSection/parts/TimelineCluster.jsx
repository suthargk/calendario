import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import CheckedIcon from "../../../../assets/icons/CheckedIcon";
import CloseSolidIcon from "../../../../assets/icons/CloseSolidIcon";
import AttendeeOutlineIcon from "../../../../assets/icons/AttendeeOutlineIcon";
import NextChevron from "../../../../assets/icons/NextChevron";
import VideoCameraIcon from "../../../../assets/icons/VideoCameraIcon";
import { getEventLeftBorderColorClass } from "../../../../color";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import { POPUP_CARD_CLASS } from "../CalendarEventCard/parts/PopupParts";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";
import { HATCH_CLASS, isJoinable, useEventLook } from "./timelineEventLook";
import { COLUMN_GAP } from "./timelineLayout";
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
      {...getSelectableClickHandlers(onToggleSelect, onClick)}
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
// right corner of its cell (the top edge is where the "Now" line's label sits
// while it has just begun), or centered on a one-line cell. A sibling of the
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
// full card (timeline cells are too small to expand in place). A lone event
// opens straight to its card, with no list to go back to.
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
                        shown.events.length > 1 && (
                          <OverlapLinkCard
                            label={overlapCountLabel}
                            onClick={onShowList}
                          />
                        ),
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
