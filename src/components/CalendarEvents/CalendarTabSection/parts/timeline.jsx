import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import dayjs from "dayjs";
import { useSelector } from "react-redux";

import useTimeFormat from "../../../../hooks/useTimeFormat";
import useTimelinePrefs from "../../../../hooks/useTimelinePrefs";
import { useTranslation } from "../../../../i18n";
import { selectHasCalendarAccount } from "../../../../store/selectors";
import { getEventSortByTime, getSelectedDateEvents } from "../../../../utils";
import { formatDurationShort, formatEventDateTime } from "../../../../utils/timeFormat";
import { buildCalendarAccounts, canEditEvent } from "../../../CreateEvent/calendarAccounts";
import {
  OPEN_DUPLICATE_EVENT,
  OPEN_EDIT_EVENT,
  openCreateEventWithRange,
  openEditEvent,
} from "../../../CreateEvent/createEventEvents";
import { BulkDeleteAlert, SelectionBar, SelectionNotice } from "./TimelineBulkDelete";
import { OPEN_ASK, openAsk } from "../../../AskAI/askEvents";
import {
  ClusterOverlay,
  SelectedBadge,
  TimelineCluster,
} from "./TimelineCluster";
import {
  AllDayChip,
  AllDayColumns,
  BufferStrips,
  HolidayChip,
  CalendarLegend,
  DayHeaders,
  FreeGaps,
  NoBreakFlags,
  WorkingHoursShade,
} from "./TimelineDecor";
import { isDeclined, TimelineLookContext } from "./timelineEventLook";
import { MoveLayer, RescheduleToastHost } from "./TimelineMove";
import { SelectionLayer } from "./TimelineSelection";
import {
  CARD_GAP,
  DRAG_GUTTER,
  findFreeGaps,
  findNoBreakSpans,
  getEventSpan,
  groupIntoClusters,
  layoutCluster,
  minSpanMinutes,
  RAIL_LEFT,
} from "./timelineLayout";
import useDragToCreate, { SNAP_MINUTES } from "./useDragToCreate";
import useDragToMove from "./useDragToMove";
import useEventSelection, {
  getSelectableClickHandlers,
  getSelectionKey,
} from "./useEventSelection";
import useRescheduleEvent from "./useRescheduleEvent";
import useTimelineKeyboard, { stepSelectedDay } from "./useTimelineKeyboard";
import useTimelineZoom, { useZoomScale } from "./useTimelineZoom";
import { formatInZone } from "../../../../utils/secondTimeZone";
import { holidaysOn } from "../HolidayStrip";
import { pointMenuHandler } from "../CalendarEventCard/EventCardDetail/parts/eventMenuRequest";
import EventContextMenu from "../CalendarEventCard/EventCardDetail/parts/EventContextMenu";

// Heights (px) of the range label's lines — the range itself (with the pill's
// padding), the dates, the "hold to continue" hint — and the room kept
// between it and a handle's time.
const LABEL_BASE_PX = 28;
const LABEL_DATES_PX = 14;
const LABEL_HINT_PX = 24;
const LABEL_HANDLE_GAP_PX = 16;
const DAY_MINUTES = 1440;
// Several days only show side by side when each gets at least this much room.
const MIN_DAY_COLUMN_PX = 120;
// The free strip right of each day's cards when several days are shown (one
// day keeps the wider DRAG_GUTTER).
const DAY_GUTTER = 10;
// Room the sticky day headers take at the top of the list.
const DAY_HEADER_PX = 32;

// Both drags listen on the grid; each ignores presses that aren't its own
// (drag-to-create takes empty space, drag-to-move takes event cells).
const mergeHandlers = (...handlerSets) => {
  const merged = {};
  handlerSets.forEach((handlers) =>
    Object.entries(handlers).forEach(([name, handler]) => {
      const previous = merged[name];
      merged[name] = previous
        ? (event) => {
            previous(event);
            handler(event);
          }
        : handler;
    }),
  );
  return merged;
};

// The element's content width, kept up to date as it resizes.
const useElementWidth = (ref) => {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};

// Events that make you busy: not ones you've declined, nor ones marked as
// leaving you free ("Show as: Available").
const isBusy = (event) => !isDeclined(event) && event.transparency !== "transparent";

export const useNow = (intervalMs = 30000) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return now;
};

// The label sits in the hour rail (same size as the pinned one, NowPin),
// with a ring on the rail's edge; the line runs from there across today's
// column (`left`/`right`: px from the grid's edges), and — when several days
// are shown — faintly across the others.
const NowMarker = ({ now, top, left, right, isMultiDay }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();

  return (
    <div
      style={{ top }}
      className="pointer-events-none absolute inset-x-0 z-10"
    >
      {isMultiDay && (
        <span
          style={{ left: RAIL_LEFT }}
          className="absolute right-0 h-px -translate-y-1/2 bg-rose-500/30"
        />
      )}
      <span
        style={{ left, right }}
        className="absolute h-0.5 -translate-y-1/2 bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.7)]"
      />
      <span
        style={{ left: RAIL_LEFT }}
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-rose-500 bg-white"
      />
      <span
        style={{ width: RAIL_LEFT - 8 }}
        className="absolute left-0 flex -translate-y-1/2 flex-col items-center rounded-md bg-rose-500 px-1 py-0.5 text-white shadow-md shadow-rose-500/30"
      >
        <span className="max-w-full truncate text-[8px] font-semibold uppercase leading-[10px] tracking-wider opacity-90">
          {t("now")}
        </span>
        <span className="whitespace-nowrap text-[10px] font-semibold leading-3 tabular-nums">
          {formatEventDateTime(now, timeFormat).time}
        </span>
      </span>
    </div>
  );
};

// Whether the Now line has scrolled out of the list's viewport, and which way.
const useNowPin = (gridRef, nowTop) => {
  const [pin, setPin] = useState(null);

  useEffect(() => {
    const grid = gridRef.current;
    const scroller = grid?.closest(".overflow-auto");
    if (nowTop === null || !scroller) {
      setPin(null);
      return undefined;
    }

    let frame = 0;
    const measure = () => {
      frame = 0;
      const y =
        grid.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        nowTop;
      setPin(y < 0 ? "above" : y > scroller.clientHeight ? "below" : null);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [gridRef, nowTop]);

  return pin;
};

// Arrow for the pinned Now bar, pointing towards where the line is.
const NowArrow = ({ direction }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="shrink-0"
  >
    {direction === "up" ? (
      <path d="M12 19V5M5 12l7-7 7 7" />
    ) : (
      <path d="M12 5v14M5 12l7 7 7-7" />
    )}
  </svg>
);

// The Now line, pinned to the list's top or bottom edge while it's scrolled
// out of sight: a small chip with the time that jumps back to it. It sits in
// the hour-label column, where no event is ever drawn, so it can't hide one.
// Two zero-height sticky anchors (one first in the list, one last) hold it at
// each edge; only the one for the line's side shows — and not at all while
// dragging out an event, when it would sit on top of the selection. `offset`:
// room to leave above the top one (for the sticky day headers).
const NowPin = ({ side, visible, now, gridRef, nowTop, offset = 0 }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const isTop = side === "top";
  const time = formatEventDateTime(now, timeFormat).time;

  const scrollToNow = () => {
    const grid = gridRef.current;
    const scroller = grid.closest(".overflow-auto");
    const y =
      grid.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      nowTop;
    scroller.scrollBy({ top: y - scroller.clientHeight / 2, behavior: "smooth" });
  };

  return (
    <div
      style={isTop ? { top: offset } : undefined}
      className={`sticky z-20 h-0 ${isTop ? "" : "bottom-0"}`}
    >
      {visible && (
        <button
          type="button"
          onClick={scrollToNow}
          title={t("jumpToNow")}
          aria-label={`${t("jumpToNow")} · ${t("now")} ${time}`}
          style={{ width: RAIL_LEFT - 6 }}
          className={`absolute left-0 flex flex-col items-center rounded-lg border border-rose-200 bg-white px-1 py-1 text-rose-500 shadow-md transition-[opacity,background-color] hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:hover:bg-slate-800 [[data-dragging]_&]:pointer-events-none [[data-dragging]_&]:opacity-0 ${
            isTop ? "top-1" : "bottom-1"
          }`}
        >
          <span className="flex max-w-full items-center gap-0.5 text-[10px] font-semibold leading-3">
            <NowArrow direction={isTop ? "up" : "down"} />
            <span className="truncate">{t("now")}</span>
          </span>
          <span className="mt-0.5 whitespace-nowrap text-[10px] font-medium leading-3 tabular-nums">
            {time}
          </span>
        </button>
      )}
    </div>
  );
};

// An all-day card in the timeline, which Cmd/Ctrl-click picks for the
// selection like a timeline cell; a plain click goes on to the card itself.
const SelectableAllDayItem = ({ isSelected, onToggle, onMenu, children }) => {
  const { onClick, onContextMenu } = getSelectableClickHandlers(onToggle, undefined, onMenu);

  return (
    <div
      onClickCapture={(e) => {
        if (!e.metaKey && !e.ctrlKey) return;
        e.stopPropagation();
        onClick(e);
      }}
      onContextMenu={onContextMenu}
      className="relative"
    >
      {children}
      {/* Drawn inside the chip, over it: the chip runs to the column's
          edge, where an outer ring would be cut off. */}
      {isSelected && (
        <>
          <span className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-inset ring-blue-500 dark:ring-blue-400" />
          <SelectedBadge className="-right-1 -top-1" />
        </>
      )}
    </div>
  );
};

const AllDayRow = ({ children }) => {
  const { t } = useTranslation();

  return (
    <div className="flex pb-2 pt-1">
      <span
        style={{ width: RAIL_LEFT }}
        className="shrink-0 truncate pr-2 pt-0.5 text-right text-[11px] leading-[14px] text-gray-500 dark:text-slate-400"
      >
        {t("allDay")}
      </span>
      <div className="min-w-0 flex-1 space-y-1 border-l border-gray-300 px-1 dark:border-slate-700">
        {children}
      </div>
    </div>
  );
};


// The "Meetings" list drawn as a day timeline: hour lines down the left, every
// hour the same height, each event placed at its real start time and running
// for its duration, and a "Now" line at the current time (today only). Events
// that overlap are drawn side by side (see timelineLayout.js). Clicking an
// event opens its full card in a popup, double-clicking one you can edit
// opens the edit sheet; Cmd/Ctrl-clicking picks it for deleting several at
// once (see useEventSelection).
//
// With "Days shown" above one (see timelinePrefs.js) and room for them, the
// following days are drawn as further columns. Minutes are then counted from
// the first day's midnight: the second day's 9 AM is minute 1440 + 540.
export const TimelineDay = ({
  eventList,
  currentFullDate,
  isSortByAsc,
  renderDetail,
  eventRefs,
  openEventIds,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const now = useNow();
  const prefs = useTimelinePrefs();
  const rootRef = useRef(null);
  const gridRef = useRef(null);
  const width = useElementWidth(rootRef);
  // Which cluster's overlay is open, and (once one is picked) which event.
  // Without a clusterId, the one holding eventId.
  const [overlay, setOverlay] = useState(null);
  // A right-click's menu: just the event's "More" menu at the pointer, no
  // popup (its "View details" opens that).
  const [eventMenu, setEventMenu] = useState(null);
  const openEventMenu = (event, point) => setEventMenu({ event, point });
  const closeEventMenu = useCallback(() => setEventMenu(null), []);

  // Editing, duplicating or asking about an event from its popup: the
  // sheet opens underneath it, so the popup gets out of the way.
  useEffect(() => {
    const closeOverlay = () => setOverlay(null);
    window.addEventListener(OPEN_EDIT_EVENT, closeOverlay);
    window.addEventListener(OPEN_DUPLICATE_EVENT, closeOverlay);
    window.addEventListener(OPEN_ASK, closeOverlay);
    return () => {
      window.removeEventListener(OPEN_EDIT_EVENT, closeOverlay);
      window.removeEventListener(OPEN_DUPLICATE_EVENT, closeOverlay);
      window.removeEventListener(OPEN_ASK, closeOverlay);
    };
  }, []);

  // An event opened from outside (picked in search) shows in the popup, as
  // timeline cells and all-day chips don't expand in place.
  const seenOpenIds = useRef(openEventIds);
  useEffect(() => {
    const added = openEventIds.filter((id) => !seenOpenIds.current.includes(id));
    seenOpenIds.current = openEventIds;
    const eventId = added.find((id) => eventList.some((event) => event.id === id));
    if (eventId) setOverlay({ clusterId: null, eventId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openEventIds]);

  const viewedDay = dayjs(
    new Date(currentFullDate.year, currentFullDate.month, currentFullDate.date),
  );
  const dayKey = viewedDay.format("YYYY-MM-DD");

  // --- Days shown, and each one's events --------------------------------
  const dayCount =
    prefs.days > 1 && width
      ? Math.max(1, Math.min(prefs.days, Math.floor((width - RAIL_LEFT) / MIN_DAY_COLUMN_PX)))
      : 1;
  const isMultiDay = dayCount > 1;
  const confirmedEventList = useSelector((state) => state.events.confirmedEventList);
  const cancelledEventList = useSelector((state) => state.events.cancelledEventList);
  const publicHolidays = useSelector((state) => state.events.publicHolidays);
  const days = useMemo(
    () =>
      Array.from({ length: dayCount }, (_, index) => {
        const date = viewedDay.add(index, "day");
        const events =
          index === 0
            ? eventList
            : getEventSortByTime(
                getSelectedDateEvents(confirmedEventList, cancelledEventList, {
                  year: date.year(),
                  month: date.month(),
                  date: date.date(),
                }),
                isSortByAsc,
              );
        return { index, date, key: date.format("YYYY-MM-DD"), events };
      }),
    // viewedDay is rebuilt every render from dayKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayKey, dayCount, eventList, confirmedEventList, cancelledEventList, isSortByAsc],
  );
  // Every event in view once (one running past midnight is in two days).
  const allEvents = useMemo(() => {
    const seen = new Set();
    return days
      .flatMap((day) => day.events)
      .filter((event) => {
        const key = getSelectionKey(event);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [days]);

  // --- Geometry ------------------------------------------------------------
  // Every hour is hourPx tall, so time ↔ y is a straight scale. Descending
  // order is the same axis mirrored, so a card's bottom edge (rather than its
  // top) lands on its start time.
  // Eased between zoom levels (see useZoomScale), so zooming animates.
  const perMinute = useZoomScale(prefs.zoom);
  const minMinutes = minSpanMinutes(perMinute);
  const total = DAY_MINUTES * perMinute;
  const flip = (y) => (isSortByAsc ? y : total - y);
  const yAt = (minuteOfDay) => flip(minuteOfDay * perMinute);
  // y in the grid → minute of the day (flipping is its own inverse).
  const minuteOfDayAt = (offset) => flip(offset) / perMinute;

  const gutter = isMultiDay ? DAY_GUTTER : DRAG_GUTTER;
  const columnWidth = isMultiDay ? (width - RAIL_LEFT) / dayCount : null;
  // Each column's extent as distances from the grid's left and right edges.
  const columnOf = (index) =>
    isMultiDay
      ? {
          left: RAIL_LEFT + index * columnWidth,
          right: width - RAIL_LEFT - (index + 1) * columnWidth,
        }
      : { left: RAIL_LEFT, right: 0 };
  // Where the cards go: the column less its gutter (and, past the first, a
  // little room after the line between days).
  const laneOf = (index) => {
    const { left, right } = columnOf(index);
    return { left: left + (index > 0 ? 3 : 0), right: right + gutter };
  };
  // x in the grid → which day's column it's over.
  const columnAt = (offsetX) =>
    isMultiDay
      ? Math.min(Math.max(Math.floor((offsetX - RAIL_LEFT) / columnWidth), 0), dayCount - 1)
      : 0;
  const geo = { yAt, perMinute, columnWidth, columnOf, laneOf, gutter };

  // Minutes from the first day's midnight (negative, or past the last day,
  // for the neighboring days) → the Date the create form is seeded with.
  const toDate = (minute) => {
    const dayOffset = Math.floor(minute / DAY_MINUTES);
    const minuteOfDay = minute - dayOffset * DAY_MINUTES;
    return viewedDay
      .add(dayOffset, "day")
      .hour(Math.floor(minuteOfDay / 60))
      .minute(minuteOfDay % 60)
      .toDate();
  };

  // --- What each day's column holds ---------------------------------------
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const { workingHours, bufferMinutes, secondZone } = prefs;
  const columns = days.map((day) => {
    const timed = day.events.filter((event) => event.start?.dateTime);
    const spans = timed.map((event) => getEventSpan(event, day.date, minMinutes));
    const busySpans = spans.filter((span) => isBusy(span.event));

    // Free time worth pointing out: inside working hours when those are set,
    // otherwise between the day's first and last event — and never already
    // gone (today starts from now, rounded up to the snap).
    let freeGaps = [];
    const isPast = day.date.endOf("day").isBefore(now);
    if (!isPast && (workingHours.enabled || busySpans.length)) {
      const window = workingHours.enabled
        ? { from: workingHours.start * 60, to: workingHours.end * 60 }
        : {
            from: Math.min(...busySpans.map((span) => span.start)),
            to: Math.max(...busySpans.map((span) => span.end)),
          };
      if (day.date.isSame(now, "day")) {
        window.from = Math.max(window.from, Math.ceil(nowMinute / SNAP_MINUTES) * SNAP_MINUTES);
      }
      // Declined events are free time, but their cards are still there: the
      // label goes in the longest part of the gap none of them covers.
      const idleSpans = spans.filter((span) => !isBusy(span.event));
      freeGaps = findFreeGaps(busySpans, window).flatMap((gap) => {
        const [open] = findFreeGaps(idleSpans, { from: gap.start, to: gap.end }, 1).sort(
          (a, b) => b.end - b.start - (a.end - a.start),
        );
        return open ? [{ ...gap, open }] : [];
      });
    }

    return {
      ...day,
      allDay: day.events.filter((event) => !event.start?.dateTime),
      holidays: holidaysOn(publicHolidays, day.key),
      clusters: groupIntoClusters(spans).map((cluster) => ({
        ...cluster,
        // Unique across days: an event running past midnight is in two.
        id: `${day.key}:${cluster.id}`,
        layout: layoutCluster(cluster, perMinute),
      })),
      busySpans,
      noBreakSpans: findNoBreakSpans(busySpans, bufferMinutes),
      freeGaps,
    };
  });
  const allClusters = columns.flatMap((column) => column.clusters);

  const todayIndex = columns.findIndex((column) => column.date.isSame(now, "day"));
  const nowHour = todayIndex >= 0 ? now.getHours() : null;
  const nowTop = todayIndex >= 0 ? yAt(nowMinute) : null;

  // --- The popup ------------------------------------------------------------
  const openCluster =
    overlay &&
    allClusters.find((cluster) =>
      overlay.clusterId
        ? cluster.id === overlay.clusterId
        : cluster.spans.some((span) => span.id === overlay.eventId),
    );
  // An all-day chip (several days shown) opens its event on its own.
  const overlayEvents = openCluster
    ? openCluster.spans.map((span) => span.event)
    : allEvents.filter((event) => event.id === overlay?.eventId).slice(0, 1);
  const overlayClusterId = openCluster?.id ?? null;

  // --- Moving events ----------------------------------------------------------
  // Events that can be dragged to another time: ones the edit sheet could
  // change, lying wholly inside one of the days shown (an overnight one is
  // drawn clipped, so there'd be no telling where its hidden part would land).
  const googleAccounts = useSelector((state) => state.accounts.google);
  const outlookAccounts = useSelector((state) => state.accounts.outlook);
  const calendarAccounts = useMemo(
    () => buildCalendarAccounts(googleAccounts, outlookAccounts),
    [googleAccounts, outlookAccounts],
  );
  const toMinute = (dateTime) => dayjs(dateTime).diff(viewedDay, "minute");
  const getMovableSpan = (event) => {
    if (!event.start?.dateTime || event.isPending || !canEditEvent(event, calendarAccounts)) {
      return null;
    }
    const start = toMinute(event.start.dateTime);
    const end = toMinute(event.end?.dateTime || event.start.dateTime);
    const isInOneDay = Math.floor(start / DAY_MINUTES) === Math.floor((end - 1) / DAY_MINUTES);
    return start >= 0 && end <= dayCount * DAY_MINUTES && end > start && isInOneDay
      ? { event, start, end }
      : null;
  };
  const isMovable = (event) => Boolean(getMovableSpan(event));
  // What double-clicking an event opens in the edit sheet (see TimelineCluster).
  const canEdit = (event) => !event.isPending && canEditEvent(event, calendarAccounts);
  const { reschedule, duplicate, toast, undo, dismissToast } = useRescheduleEvent();

  const selection = useEventSelection({
    eventList: allEvents,
    dayKey,
    scopeRef: gridRef,
  });

  // Where to draw an event being dragged (drawn at least minMinutes
  // tall, like its cell) — in the column of the day it's over — and its new
  // times.
  const projectMove = (preview) => {
    const column = Math.floor(preview.start / DAY_MINUTES);
    const originColumn = Math.floor(preview.origin / DAY_MINUTES);
    const base = column * DAY_MINUTES;
    const shownEnd = Math.min(
      Math.max(preview.end, preview.start + minMinutes) - base,
      DAY_MINUTES,
    );
    const y1 = yAt(preview.start - base);
    const y2 = yAt(shownEnd);
    const timeOf = (minute) => formatEventDateTime(toDate(minute), timeFormat).time;
    const dateOf = (minute) => formatEventDateTime(toDate(minute), timeFormat).shortDate;

    return {
      event: preview.event,
      isCopy: preview.isCopy,
      top: Math.min(y1, y2),
      height: Math.abs(y2 - y1) - CARD_GAP,
      left: preview.left + (column - originColumn) * (columnWidth ?? 0),
      width: preview.width,
      laneLeft: RAIL_LEFT,
      range: `${isMultiDay ? `${dateOf(preview.start)}, ` : ""}${timeOf(preview.start)} – ${timeOf(preview.end)}`,
      duration: formatDurationShort(preview.end - preview.start),
    };
  };

  // --- Dragging out a new event --------------------------------------------
  // The column a press on empty space landed in; the drag stays in that day.
  const createColumn = useRef(0);
  const pickColumn = {
    onPointerDown: (event) => {
      const rect = gridRef.current.getBoundingClientRect();
      createColumn.current = columnAt(event.clientX - rect.left);
    },
  };

  // The part of the grid currently scrolled into view (grid coordinates), so
  // the label can sit in the middle of what's visible, not of a block whose
  // middle may be far off-screen.
  const getViewport = () => {
    const grid = gridRef.current;
    const scroller = grid?.closest(".overflow-auto");
    if (!grid || !scroller) return { top: 0, bottom: total };
    const gridRect = grid.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    return {
      top: scrollerRect.top - gridRect.top + (isMultiDay ? DAY_HEADER_PX : 0),
      bottom: scrollerRect.bottom - gridRect.top,
    };
  };

  // Where and how to draw a selection; drawn only where it overlaps its
  // day, the label carrying the rest.
  const projectSelection = (selection) => {
    const column = createColumn.current;
    const base = column * DAY_MINUTES;
    const from = Math.max(selection.start, base) - base;
    const to = Math.min(selection.end, base + DAY_MINUTES) - base;
    const blockTop = Math.min(yAt(from), yAt(to));
    const blockBottom = Math.max(yAt(from), yAt(to));

    // The guide runs between the two handles and its arrow points from where
    // the drag began to the block's other end (where the pointer is).
    const anchorMinute = Math.min(Math.max(selection.anchor, base), base + DAY_MINUTES);
    const anchorY = yAt(anchorMinute - base);
    const isAnchorAtTop = anchorY - blockTop <= blockBottom - anchorY;

    // "Sep 26 → Sep 27" once the range leaves the day it started on.
    const startDate = formatEventDateTime(toDate(selection.start), timeFormat).shortDate;
    const endDate = formatEventDateTime(toDate(selection.end), timeFormat).shortDate;
    const timeOf = (minute) => formatEventDateTime(toDate(minute), timeFormat).time;

    // A handle's label: just the time, plus the date when it's on another day.
    const handleLabel = (minute) =>
      minute >= base && minute < base + DAY_MINUTES
        ? timeOf(minute)
        : `${formatEventDateTime(toDate(minute), timeFormat).shortDate}, ${timeOf(minute)}`;
    // Handles only where the block actually ends; a range running past the
    // day's edge has its real start/end off-grid.
    const isStartInGrid = selection.start >= base;
    const isEndInGrid = selection.end <= base + DAY_MINUTES;
    const startHandle = isStartInGrid && {
      label: handleLabel(selection.start),
      y: yAt(selection.start - base),
    };
    const endHandle = isEndInGrid && {
      label: handleLabel(selection.end),
      y: yAt(selection.end - base),
    };
    // Chronological start is at the top, unless the day is drawn reversed.
    const [topHandle, bottomHandle] = isSortByAsc
      ? [startHandle, endHandle]
      : [endHandle, startHandle];

    // Parked at the top or bottom of the day: what to do to run into the
    // neighboring one.
    const edgeDate = selection.edge
      ? formatEventDateTime(
          toDate(selection.edge > 0 ? selection.end : selection.start - 1),
          timeFormat,
        ).shortDate
      : null;

    const dates = startDate === endDate ? null : `${startDate} → ${endDate}`;

    // One label for the range, its dates and (parked at an edge) the hint.
    // It goes in the middle of the visible slice of the block, clear of the
    // handles' times; a block too short to fit it between them gets it just
    // outside instead — above, or below when there's no room above.
    const labelHalf =
      (LABEL_BASE_PX + (dates ? LABEL_DATES_PX : 0) + (edgeDate ? LABEL_HINT_PX : 0)) / 2;
    const clearance = labelHalf + LABEL_HANDLE_GAP_PX;
    const inGrid = (y) => Math.min(Math.max(y, labelHalf + 2), total - labelHalf - 2);
    let labelY;
    if (blockBottom - blockTop >= 2 * clearance) {
      const viewport = getViewport();
      const visibleTop = Math.max(blockTop, viewport.top + 28);
      const visibleBottom = Math.min(blockBottom, viewport.bottom - 28);
      const middle =
        visibleBottom > visibleTop ? (visibleTop + visibleBottom) / 2 : (blockTop + blockBottom) / 2;
      labelY = Math.min(Math.max(middle, blockTop + clearance), blockBottom - clearance);
    } else {
      labelY =
        blockTop - clearance >= labelHalf + 2 ? blockTop - clearance : blockBottom + clearance;
    }
    labelY = inGrid(labelY);

    const lane = columnOf(column);
    return {
      phase: selection.phase,
      left: lane.left,
      right: lane.right,
      top: blockTop,
      height: blockBottom - blockTop,
      topHandle: topHandle && { ...topHandle, active: !isAnchorAtTop },
      bottomHandle: bottomHandle && { ...bottomHandle, active: isAnchorAtTop },
      lineFrom: blockTop + 10,
      lineTo: blockBottom - 10,
      arrowY: isAnchorAtTop ? blockBottom - 10 : blockTop + 10,
      arrow: isAnchorAtTop ? "down" : "up",
      labelY,
      time: `${timeOf(selection.start)} – ${timeOf(selection.end)} · ${formatDurationShort(selection.end - selection.start)}`,
      range: `${timeOf(selection.start)} – ${timeOf(selection.end)}`,
      duration: formatDurationShort(selection.end - selection.start),
      dates,
      hint: edgeDate && {
        text: t("dragHoldToContinue").replace("{date}", edgeDate),
        direction: selection.edge > 0 ? "down" : "up",
      },
    };
  };

  // Creating needs a connected account; without one the sheet wouldn't open.
  const canCreate = useSelector(selectHasCalendarAccount);
  const drag = useDragToCreate({
    enabled: canCreate,
    gridRef,
    insetLeft: RAIL_LEFT,
    minuteAt: (offset) => createColumn.current * DAY_MINUTES + minuteOfDayAt(offset),
    // Read when the drag needs them, after the press has picked the column.
    bounds: {
      get min() {
        return createColumn.current * DAY_MINUTES;
      },
      get max() {
        return (createColumn.current + 1) * DAY_MINUTES;
      },
    },
    onCommit: (start, end) => openCreateEventWithRange(toDate(start), toDate(end)),
  });
  const move = useDragToMove({
    enabled: true,
    gridRef,
    minuteAt: (offsetY, offsetX) => columnAt(offsetX) * DAY_MINUTES + minuteOfDayAt(offsetY),
    bounds: { min: 0, max: dayCount * DAY_MINUTES },
    getItem: (eventId) => {
      const event = allEvents.find((item) => item.id === eventId);
      return event ? getMovableSpan(event) : null;
    },
    onCommit: (item, start, end, { isCopy }) =>
      (isCopy ? duplicate : reschedule)(item.event, toDate(start), toDate(end)),
  });

  useTimelineZoom({ gridRef, zoom: prefs.zoom, perMinute });
  // An event picked with the Delete key is only picked for that question:
  // saying no lets go of it again.
  const pickedByKeyboard = useRef(false);
  useEffect(() => {
    if (selection.isConfirmOpen || !pickedByKeyboard.current) return;
    pickedByKeyboard.current = false;
    selection.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection.isConfirmOpen]);
  useTimelineKeyboard({
    gridRef,
    isBlocked: Boolean(overlay) || selection.isConfirmOpen,
    // The focused event goes through the same confirm step as a selection
    // (with one already picked, Delete is the selection's — see useEventSelection).
    onDeleteEvent: (eventId) => {
      const event = allEvents.find((item) => item.id === eventId);
      if (!event || selection.count > 0) return;
      selection.toggle(event);
      if (event.provider === "zoom") return;
      pickedByKeyboard.current = true;
      selection.setIsConfirmOpen(true);
    },
  });

  const nowPin = useNowPin(gridRef, nowTop);

  const handlers = mergeHandlers(pickColumn, move.moveHandlers, drag.handlers, {
    // A plain press on empty space lets go of the selection.
    onPointerDown: (event) => {
      if (!event.metaKey && !event.ctrlKey && !event.target.closest("button")) {
        selection.clear();
      }
    },
  });

  const grid = (
    <div ref={gridRef} {...handlers} className="relative" style={{ height: total }}>
      <WorkingHoursShade columns={columns} geo={geo} workingHours={workingHours} />
      <div
        style={{ left: RAIL_LEFT }}
        className="absolute inset-y-0 border-l border-gray-300 dark:border-slate-700"
      />
      {columns.slice(1).map((column) => (
        <div
          key={column.key}
          style={{ left: columnOf(column.index).left }}
          className="absolute inset-y-0 border-l border-gray-200 dark:border-slate-700/70"
        />
      ))}
      {Array.from({ length: 24 }, (_, hour) => (
        <div
          key={hour}
          style={{ top: yAt(hour * 60) }}
          className="absolute inset-x-0 flex -translate-y-1/2 items-center"
        >
          <span
            style={{ width: RAIL_LEFT }}
            className={`shrink-0 truncate pr-2 text-right text-[11px] leading-[14px] ${
              hour === nowHour
                ? "font-semibold text-gray-900 dark:text-slate-50"
                : "text-gray-500 dark:text-slate-400"
            }`}
          >
            {formatEventDateTime(viewedDay.hour(hour).toDate(), timeFormat).time}
          </span>
          {/* The second time zone hangs just under the line, so the hour
              itself stays centered on it. */}
          {secondZone && (
            <span
              style={{ width: RAIL_LEFT }}
              className="absolute left-0 top-full truncate pr-2 text-right text-[9.5px] leading-[11px] text-gray-400 dark:text-slate-500"
            >
              {formatInZone(viewedDay.hour(hour).toDate(), secondZone, timeFormat)}
            </span>
          )}
          <span className="flex-1 border-t border-dotted border-gray-300 dark:border-slate-700" />
        </div>
      ))}
      {/* The end of the day (midnight): closes off the last hour, unlabeled
          so it isn't read as this day's 12 AM. */}
      <div
        style={{ top: yAt(DAY_MINUTES), left: RAIL_LEFT }}
        className="absolute right-0 -translate-y-1/2 border-t border-dotted border-gray-300 dark:border-slate-700"
      />
      <BufferStrips columns={columns} geo={geo} bufferMinutes={bufferMinutes} />
      {canCreate && (
        <FreeGaps
          columns={columns}
          geo={geo}
          onCreate={(index, start, end) =>
            openCreateEventWithRange(
              toDate(index * DAY_MINUTES + start),
              toDate(index * DAY_MINUTES + end),
            )
          }
        />
      )}
      {columns.flatMap((column) =>
        column.clusters.map((cluster) => {
          const { layout } = cluster;
          const top = cluster.start * perMinute;
          const lane = laneOf(column.index);

          return (
            <TimelineCluster
              key={cluster.id}
              cluster={cluster}
              layout={layout}
              top={isSortByAsc ? top : total - top - layout.height}
              left={lane.left}
              right={lane.right}
              laneWidth={width ? width - lane.left - lane.right : null}
              isSortByAsc={isSortByAsc}
              now={now}
              eventRefs={eventRefs}
              isMovable={isMovable}
              isSelected={selection.isSelected}
              onToggleSelect={selection.toggle}
              onOpenEvent={(clusterId, eventId) => {
                selection.clear();
                setOverlay({ clusterId, eventId });
              }}
              onOpenList={(clusterId) => {
                selection.clear();
                setOverlay({ clusterId, eventId: null });
              }}
              onEventMenu={openEventMenu}
              canEdit={canEdit}
              onEditEvent={(event) => {
                selection.clear();
                openEditEvent(event);
              }}
            />
          );
        }),
      )}
      <NoBreakFlags columns={columns} geo={geo} />
      <SelectionLayer store={drag.selectionStore} project={projectSelection} left={RAIL_LEFT} />
      <MoveLayer store={move.moveStore} project={projectMove} now={now} />
      {nowTop !== null && (
        <NowMarker now={now} top={nowTop} isMultiDay={isMultiDay} {...columnOf(todayIndex)} />
      )}
    </div>
  );

  // All-day events as compact chips, like the timed events below them — per
  // day column when several days are shown.
  const allDayRow = isMultiDay ? (
    <AllDayColumns
      columns={columns}
      geo={geo}
      now={now}
      onOpenEvent={(eventId) => setOverlay({ clusterId: null, eventId })}
      onEventMenu={openEventMenu}
    />
  ) : (
    (columns[0].allDay.length > 0 || columns[0].holidays.length > 0) && (
      <AllDayRow>
        {columns[0].holidays.map((holiday) => (
          <HolidayChip key={holiday.id} holiday={holiday} />
        ))}
        {columns[0].allDay.map((event) => (
          <SelectableAllDayItem
            key={getSelectionKey(event)}
            isSelected={selection.isSelected(event)}
            onToggle={() => selection.toggle(event)}
            onMenu={pointMenuHandler((point) => openEventMenu(event, point))}
          >
            <AllDayChip
              event={event}
              now={now}
              showIcon
              onOpen={() => setOverlay({ clusterId: null, eventId: event.id })}
            />
          </SelectableAllDayItem>
        ))}
      </AllDayRow>
    )
  );

  return (
    <TimelineLookContext.Provider value={{ colorBy: prefs.colorBy }}>
      <div ref={rootRef} className="pt-2">
        {isMultiDay && (
          <DayHeaders
            columns={columns}
            geo={geo}
            now={now}
            onSelectDay={(index) => index && stepSelectedDay(index)}
          />
        )}
        {nowTop !== null && (
          <NowPin
            side="top"
            offset={isMultiDay ? DAY_HEADER_PX : 0}
            visible={nowPin === "above"}
            now={now}
            gridRef={gridRef}
            nowTop={nowTop}
          />
        )}
        {prefs.colorBy === "calendar" && <CalendarLegend events={allEvents} />}
        {isSortByAsc && allDayRow}
        {grid}
        {!isSortByAsc && allDayRow}
        {nowTop !== null && (
          <NowPin side="bottom" visible={nowPin === "below"} now={now} gridRef={gridRef} nowTop={nowTop} />
        )}
        {eventMenu && (
          <EventContextMenu
            key={`${eventMenu.event.id}:${eventMenu.point.x}:${eventMenu.point.y}`}
            event={eventMenu.event}
            point={eventMenu.point}
            onShowDetail={() => setOverlay({ clusterId: null, eventId: eventMenu.event.id })}
            onClose={closeEventMenu}
          />
        )}
        <ClusterOverlay
          events={overlayEvents}
          openEventId={overlay?.eventId}
          onSelectEvent={(eventId) => setOverlay({ clusterId: overlayClusterId, eventId })}
          onShowList={() => setOverlay({ clusterId: overlayClusterId, eventId: null })}
          onClose={() => setOverlay(null)}
          renderDetail={renderDetail}
        />
        <RescheduleToastHost
          toast={toast}
          formatRange={(event) =>
            `${formatEventDateTime(event.start.dateTime, timeFormat).time} – ${
              formatEventDateTime(event.end.dateTime, timeFormat).time
            }`
          }
          onUndo={undo}
          onDone={dismissToast}
        />
        <SelectionBar
          count={toast ? 0 : selection.count}
          onDelete={() => selection.setIsConfirmOpen(true)}
          onAsk={() => openAsk({ selection: selection.selectedEvents })}
          onClear={selection.clear}
        />
        <SelectionNotice
          notice={selection.notice}
          isRaised={!toast && selection.count > 0}
        />
        <BulkDeleteAlert
          events={selection.selectedEvents}
          isOpen={selection.isConfirmOpen}
          setIsOpen={selection.setIsConfirmOpen}
          dateLabel={formatEventDateTime(viewedDay.toDate(), timeFormat).shortDate}
          onDeleted={selection.clear}
        />
      </div>
    </TimelineLookContext.Provider>
  );
};
