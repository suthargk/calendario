import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import dayjs from "dayjs";
import { useSelector } from "react-redux";

import useTimeFormat from "../../../../hooks/useTimeFormat";
import { useTranslation } from "../../../../i18n";
import { openCreateEventWithRange } from "../../../CreateEvent/createEventEvents";
import useAccentClasses from "../../../common/useAccentClasses";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import { ClusterOverlay, TimelineCluster } from "./TimelineCluster";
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

// The highlighted range while dragging out a new event (and for a moment
// after release, as the create sheet opens).
// top/height ease over 100 ms, so the 15-minute snapping glides after the
// pointer instead of jumping (it isn't applied on first paint, only on change).
const SelectionBlock = ({ top, height, label }) => {
  const accent = useAccentClasses();

  return (
    <div
      role="status"
      style={{ top, height: Math.max(height, 18), left: RAIL_LEFT }}
      className={`pointer-events-none absolute right-0 z-[5] flex items-center justify-center overflow-hidden rounded-xl border-2 transition-[top,height] duration-100 ease-out motion-reduce:transition-none ${accent.border} ${accent.fill} bg-opacity-25 dark:bg-opacity-30`}
    >
      <span className={`truncate px-2 text-xs font-medium ${accent.text} dark:text-slate-100`}>
        {label}
      </span>
    </div>
  );
};

// Subscribes to the drag's selection on its own, so a pointer move re-renders
// this block and nothing else. `project` turns a selection into where and how
// to draw it.
const SelectionLayer = ({ store, project }) => {
  const selection = useSyncExternalStore(store.subscribe, store.get);
  if (!selection) return null;

  const { top, height, label } = project(selection);
  return <SelectionBlock top={top} height={height} label={label} />;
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
  const timeFormat = useTimeFormat();
  const now = useNow();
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
    // "9:00 PM", or "Sep 24, 3:00 AM" once the range leaves the viewed day.
    const formatSelectionTime = (minute) => {
      const { time, shortDate } = formatEventDateTime(toDate(minute), timeFormat);
      return minute >= 0 && minute < 1440 ? time : `${shortDate}, ${time}`;
    };

    dragAxis = {
      // Pointer offset from the grid's top (in the axis's drawing direction) → minute.
      minuteAt: (offset) => rangeStart + minuteAt(flip(offset)),
      bounds: { min: rangeStart, max: rangeStart + rangeMinutes },
      commit: (start, end) => openCreateEventWithRange(toDate(start), toDate(end)),
    };

    // Where and how to draw a selection; drawn only where it overlaps this
    // day, the label carrying the rest.
    const projectSelection = (selection) => {
      const from = Math.max(selection.start, rangeStart) - rangeStart;
      const to = Math.min(selection.end, rangeStart + rangeMinutes) - rangeStart;

      return {
        top: Math.min(flip(yOf(from)), flip(yOf(to))),
        height: Math.abs(yOf(to) - yOf(from)),
        label: `${formatSelectionTime(selection.start)} – ${formatSelectionTime(selection.end)}`,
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
        <SelectionLayer store={selectionStore} project={projectSelection} />
        {nowHour !== null && (
          <NowMarker now={now} top={flip(yOf(nowMinute - rangeStart))} />
        )}
      </div>
    );
  }

  // Creating needs a connected account; without one the sheet wouldn't open.
  const canCreate = useSelector(
    (state) => state.user.isSignedIn || state.outlookUser.isSignedIn,
  );
  const gridRef = useRef(null);
  const drag = useDragToCreate({
    enabled: canCreate && Boolean(dragAxis),
    gridRef,
    insetLeft: RAIL_LEFT,
    minuteAt: dragAxis?.minuteAt ?? (() => 0),
    bounds: dragAxis?.bounds ?? { min: 0, max: 0 },
    onCommit: dragAxis?.commit ?? (() => {}),
  });
  const grid = renderGrid?.({ gridRef, ...drag });

  return (
    <div className="pt-2">
      {isSortByAsc && allDayRow}
      {grid}
      {!isSortByAsc && allDayRow}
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
