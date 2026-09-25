import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import dayjs from "dayjs";
import { useSelector } from "react-redux";

import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { openCreateEventWithRange } from "../../../CreateEvent/createEventEvents";
import { formatDurationShort, formatEventDateTime } from "../../../../utils/timeFormat";
import { ClusterOverlay, TimelineCluster } from "./TimelineCluster";
import { SelectionLayer } from "./TimelineSelection";
import {
  CARD_GAP,
  computeAxis,
  DEFAULT_CARD_PX,
  getEventSpan,
  groupIntoClusters,
  HOUR_PX,
  HOUR_RANGE,
  layoutCluster,
} from "./timelineLayout";
import useDragToCreate from "./useDragToCreate";

const RAIL_LEFT = 64;
// Cards stop this far short of the right edge, leaving a strip that's always
// free to press and drag in — otherwise there'd be no way to start a new event
// during an existing one.
const DRAG_GUTTER = 22;
const HINT_HEIGHT = 30;

export const useNow = (intervalMs = 30000) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return now;
};

// A card fills its whole time span (`minHeight`, from the event's duration),
// growing past it only when it expands. Its height is reported back up for the
// layout, which never feeds into minHeight, so collapsing shrinks it again.
const MeasuredEvent = ({ id, top, minHeight, onHeight, children }) => {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const report = () => onHeight(id, element.offsetHeight);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(element);
    return () => observer.disconnect();
  }, [id, onHeight]);

  return (
    <div
      ref={ref}
      data-timeline-item
      style={{ top, left: RAIL_LEFT, right: DRAG_GUTTER, minHeight }}
      // The wrapper's child is the card's ref div and its child the card
      // itself; both stretch to the wrapper's min-height. The card is a <button>,
      // which would centre its content vertically once taller than it needs.
      className="absolute z-[1] flex flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col [&>div>button]:flex-1 [&>div>button]:!flex [&>div>button]:flex-col [&>div>button]:justify-start"
    >
      {children}
    </div>
  );
};

const NowMarker = ({ now, top }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();

  return (
    <div
      style={{ top, left: RAIL_LEFT }}
      className="pointer-events-none absolute right-0 z-10 flex -translate-y-1/2 items-center"
    >
      <span className="-ml-[5px] h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" />
      <span className="h-px flex-1 bg-rose-500" />
      <span className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-medium leading-none text-white">
        {t("now")} • {formatEventDateTime(now, timeFormat).time}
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
// out of sight, as a full-width bar with a "Jump to now" action. Two
// zero-height sticky anchors (one first in the list, one last) hold it at
// each edge; only the one for the line's side shows — and not at all while
// dragging out an event, when it would sit on top of the selection.
const NowPin = ({ side, visible, now, gridRef, nowTop }) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const isTop = side === "top";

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
      className={`sticky z-20 h-0 ${isTop ? "top-0" : "bottom-0"}`}
    >
      {visible && (
        <button
          type="button"
          onClick={scrollToNow}
          className={`absolute inset-x-0 flex items-center rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-left text-rose-500 shadow-md transition-[opacity,background-color] hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 [[data-dragging]_&]:pointer-events-none [[data-dragging]_&]:opacity-0 ${
            isTop ? "top-1" : "bottom-1"
          }`}
        >
          <NowArrow direction={isTop ? "up" : "down"} />
          <span className="ml-1.5 flex-1 text-[11px] font-medium">
            {t("now")} • {formatEventDateTime(now, timeFormat).time}
          </span>
          <span className="mr-2.5 h-3.5 w-px bg-gray-200 dark:bg-slate-700" />
          <span className="text-[10px] font-medium">{t("jumpToNow")}</span>
        </button>
      )}
    </div>
  );
};

const AllDayRow = ({ children }) => {
  const { t } = useTranslation();

  return (
    <div className="flex pb-2">
      <span
        style={{ width: RAIL_LEFT }}
        className="shrink-0 truncate pr-2 pt-[18px] text-right text-[11px] leading-[14px] text-gray-500 dark:text-slate-400"
      >
        {t("allDay")}
      </span>
      <div className="min-w-0 flex-1 space-y-2 border-l border-gray-300 dark:border-slate-700">
        {children}
      </div>
    </div>
  );
};

// The "Meetings" list drawn as a day timeline: hour lines down the left, each
// event placed at its real start time and running for its duration, and a
// "Now" line at the current time (today only). Events that overlap are drawn
// side by side (see timelineLayout.js).
export const TimelineDay = ({
  eventList,
  currentFullDate,
  isSortByAsc,
  renderEvent,
  renderDetail,
  eventRefs,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const now = useNow();
  const gridRef = useRef(null);
  const [heights, setHeights] = useState({});
  // Which cluster's overlay is open, and (once one is picked) which event.
  const [overlay, setOverlay] = useState(null);

  const handleHeight = useCallback((id, height) => {
    setHeights((prev) =>
      Math.abs((prev[id] ?? 0) - height) < 0.5 ? prev : { ...prev, [id]: height },
    );
  }, []);

  const viewedDay = dayjs(
    new Date(currentFullDate.year, currentFullDate.month, currentFullDate.date),
  );
  const nowHour = viewedDay.isSame(now, "day") ? now.getHours() : null;

  const allDayEvents = eventList.filter((event) => !event.start?.dateTime);
  const timedEvents = eventList.filter((event) => event.start?.dateTime);
  const spans = timedEvents.map((event) => getEventSpan(event, viewedDay));
  const range = HOUR_RANGE;

  const allDayRow = allDayEvents.length > 0 && (
    <AllDayRow>{allDayEvents.map(renderEvent)}</AllDayRow>
  );

  let renderGrid = null;
  let dragAxis = null;
  let nowTop = null;
  let overlayEvents = [];
  if (range) {
    const rangeStart = range.first * 60;
    const perMinute = HOUR_PX / 60;
    const clusters = groupIntoClusters(spans).map((cluster) => ({
      ...cluster,
      layout: cluster.spans.length > 1 ? layoutCluster(cluster) : null,
    }));

    const { tops, yOf, minuteAt, total } = computeAxis(
      clusters.map((cluster) => {
        const { layout } = cluster;
        const single = cluster.spans[0];
        const cardHeight = heights[single.id] ?? DEFAULT_CARD_PX;

        return {
          id: cluster.id,
          start: cluster.start,
          end: cluster.end,
          spanPx: layout
            ? layout.height
            : Math.max(cardHeight + CARD_GAP, (cluster.end - cluster.start) * perMinute),
          tail: layout?.tail ?? 0,
        };
      }),
      rangeStart,
      (range.last - range.first + 1) * 60,
    );
    // Descending order is the same axis mirrored, so a card's bottom edge
    // (rather than its top) lands on its start time.
    const flip = (y) => (isSortByAsc ? y : total - y);
    const hours = Array.from(
      { length: range.last - range.first + 1 },
      (_, i) => range.first + i,
    );
    const nowMinute = now.getHours() * 60 + now.getMinutes();
    nowTop = nowHour !== null ? flip(yOf(nowMinute - rangeStart)) : null;

    const openCluster = clusters.find((cluster) => cluster.id === overlay?.clusterId);
    overlayEvents = openCluster ? openCluster.spans.map((span) => span.event) : [];

    const rangeMinutes = (range.last - range.first + 1) * 60;
    // Minutes from the viewed day's midnight (negative, or 1440 and beyond, for
    // the neighboring days) → the Date the create form is seeded with.
    const toDate = (minute) => {
      const dayOffset = Math.floor(minute / 1440);
      const minuteOfDay = minute - dayOffset * 1440;
      return viewedDay
        .add(dayOffset, "day")
        .hour(Math.floor(minuteOfDay / 60))
        .minute(minuteOfDay % 60)
        .toDate();
    };
    dragAxis = {
      // Pointer offset from the grid's top (in the axis's drawing direction) → minute.
      minuteAt: (offset) => rangeStart + minuteAt(flip(offset)),
      bounds: { min: rangeStart, max: rangeStart + rangeMinutes },
      commit: (start, end) => openCreateEventWithRange(toDate(start), toDate(end)),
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
        top: scrollerRect.top - gridRect.top,
        bottom: scrollerRect.bottom - gridRect.top,
      };
    };

    // Where and how to draw a selection; drawn only where it overlaps this
    // day, the label carrying the rest.
    const projectSelection = (selection) => {
      const from = Math.max(selection.start, rangeStart) - rangeStart;
      const to = Math.min(selection.end, rangeStart + rangeMinutes) - rangeStart;
      const blockTop = Math.min(flip(yOf(from)), flip(yOf(to)));
      const blockBottom = Math.max(flip(yOf(from)), flip(yOf(to)));

      // The guide runs between the two handles and its arrow points from where
      // the drag began to the block's other end (where the pointer is).
      const anchorMinute = Math.min(
        Math.max(selection.anchor, rangeStart),
        rangeStart + rangeMinutes,
      );
      const anchorY = flip(yOf(anchorMinute - rangeStart));
      const isAnchorAtTop = anchorY - blockTop <= blockBottom - anchorY;

      // Centered in the visible slice of the block.
      const viewport = getViewport();
      const visibleTop = Math.max(blockTop, viewport.top + 28);
      const visibleBottom = Math.min(blockBottom, viewport.bottom - 28);
      const labelY =
        visibleBottom > visibleTop
          ? (visibleTop + visibleBottom) / 2
          : (blockTop + blockBottom) / 2;

      // "Sep 26 → Sep 27" once the range leaves the day it started on.
      const startDate = formatEventDateTime(toDate(selection.start), timeFormat).shortDate;
      const endDate = formatEventDateTime(toDate(selection.end), timeFormat).shortDate;
      const timeOf = (minute) => formatEventDateTime(toDate(minute), timeFormat).time;

      // A handle's label: just the time, plus the date when it's on another day.
      const handleLabel = (minute) =>
        minute >= 0 && minute < 1440
          ? timeOf(minute)
          : `${formatEventDateTime(toDate(minute), timeFormat).shortDate}, ${timeOf(minute)}`;
      // Handles only where the block actually ends; a range running past the
      // day's edge has its real start/end off-grid.
      const isStartInGrid = selection.start >= rangeStart;
      const isEndInGrid = selection.end <= rangeStart + rangeMinutes;
      const startHandle = isStartInGrid && {
        label: handleLabel(selection.start),
        y: flip(yOf(selection.start - rangeStart)),
      };
      const endHandle = isEndInGrid && {
        label: handleLabel(selection.end),
        y: flip(yOf(selection.end - rangeStart)),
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

      return {
        phase: selection.phase,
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
        dates: startDate === endDate ? null : `${startDate} → ${endDate}`,
        hint: edgeDate && {
          text: t("dragHoldToContinue").replace("{date}", edgeDate),
          direction: selection.edge > 0 ? "down" : "up",
          // Just inside the block's end at that edge, and inside the grid —
          // poking out past it would make the list scrollable further, which
          // autoscroll then chases.
          top: Math.min(
            Math.max(selection.edge > 0 ? blockBottom - HINT_HEIGHT - 8 : blockTop + 8, 0),
            total - HINT_HEIGHT,
          ),
        },
      };
    };

    renderGrid = ({ gridRef, selectionStore, handlers }) => (
      <div
        ref={gridRef}
        {...handlers}
        className="relative"
        style={{ height: total }}
      >
        <div
          style={{ left: RAIL_LEFT }}
          className="absolute inset-y-0 border-l border-gray-300 dark:border-slate-700"
        />
        {hours.map((hour) => (
          <div
            key={hour}
            style={{ top: flip(yOf(hour * 60 - rangeStart)) }}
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
            <span className="flex-1 border-t border-dotted border-gray-300 dark:border-slate-700" />
          </div>
        ))}
        {clusters.map((cluster) => {
          const top = tops[cluster.id];

          if (cluster.layout) {
            const blockHeight = cluster.layout.height + cluster.layout.tail;

            return (
              <TimelineCluster
                key={cluster.id}
                cluster={cluster}
                layout={cluster.layout}
                top={isSortByAsc ? top : total - top - blockHeight}
                left={RAIL_LEFT}
                right={DRAG_GUTTER}
                isSortByAsc={isSortByAsc}
                now={now}
                eventRefs={eventRefs}
                onOpenEvent={(clusterId, eventId) =>
                  setOverlay({ clusterId, eventId })
                }
                onOpenList={(clusterId) => setOverlay({ clusterId, eventId: null })}
              />
            );
          }

          const { event } = cluster.spans[0];
          const height = heights[event.id] ?? DEFAULT_CARD_PX;

          return (
            <MeasuredEvent
              key={cluster.id}
              id={event.id}
              top={isSortByAsc ? top : total - top - height}
              minHeight={Math.max((cluster.end - cluster.start) * perMinute - CARD_GAP, 0)}
              onHeight={handleHeight}
            >
              {renderEvent(event)}
            </MeasuredEvent>
          );
        })}
        <SelectionLayer store={selectionStore} project={projectSelection} left={RAIL_LEFT} />
        {nowHour !== null && (
          <NowMarker now={now} top={nowTop} />
        )}
      </div>
    );
  }

  // Creating needs a connected account; without one the sheet wouldn't open.
  const canCreate = useSelector(
    (state) => state.user.isSignedIn || state.outlookUser.isSignedIn,
  );
  const drag = useDragToCreate({
    enabled: canCreate && Boolean(dragAxis),
    gridRef,
    insetLeft: RAIL_LEFT,
    minuteAt: dragAxis?.minuteAt ?? (() => 0),
    bounds: dragAxis?.bounds ?? { min: 0, max: 0 },
    onCommit: dragAxis?.commit ?? (() => {}),
  });
  const grid = renderGrid?.({ gridRef, ...drag });
  const nowPin = useNowPin(gridRef, nowTop);

  return (
    <div className="pt-2">
      {nowTop !== null && (
        <NowPin side="top" visible={nowPin === "above"} now={now} gridRef={gridRef} nowTop={nowTop} />
      )}
      {isSortByAsc && allDayRow}
      {grid}
      {!isSortByAsc && allDayRow}
      {nowTop !== null && (
        <NowPin side="bottom" visible={nowPin === "below"} now={now} gridRef={gridRef} nowTop={nowTop} />
      )}
      <ClusterOverlay
        events={overlayEvents}
        openEventId={overlay?.eventId}
        onSelectEvent={(eventId) => setOverlay((prev) => ({ ...prev, eventId }))}
        onShowList={() => setOverlay((prev) => ({ ...prev, eventId: null }))}
        onClose={() => setOverlay(null)}
        renderDetail={renderDetail}
      />
    </div>
  );
};
