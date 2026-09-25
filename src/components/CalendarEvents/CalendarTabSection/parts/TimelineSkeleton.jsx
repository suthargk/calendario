import dayjs from "dayjs";

import useTimeFormat from "../../../../hooks/useTimeFormat";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import { CARD_GAP, DRAG_GUTTER, HOUR_PX, RAIL_LEFT } from "./timelineLayout";

// The loading state of the day timeline: the real hour grid straight away (its
// labels don't depend on any data) with pulsing blocks where events will be.
// Shown scrolled to the working day, since a list of empty night hours would
// look like there's nothing there.
const FIRST_VISIBLE_HOUR = 8;

// Placeholder events: [start minute, end minute, column, columns]. A couple
// stacked, then two side by side, then a lone one — the shapes a real day has.
// Each is at least MIN_BLOCK_PX tall so its icon and three bars always fit.
const PLACEHOLDERS = [
  [8 * 60 + 15, 9 * 60 + 30, 0, 1],
  [9 * 60 + 40, 10 * 60 + 45, 0, 1],
  [11 * 60, 12 * 60 + 15, 0, 2],
  [11 * 60 + 20, 12 * 60 + 30, 1, 2],
  [13 * 60, 14 * 60 + 15, 0, 1],
];
const MIN_BLOCK_PX = 84;
const COLUMN_GAP = 6;

const Bar = ({ className }) => (
  <div className={`h-2.5 rounded-full bg-gray-200 dark:bg-slate-600/70 ${className}`} />
);

// One placeholder event: a round icon and three bars of different lengths,
// with a light sweep across it.
const PlaceholderBlock = ({ style }) => (
  <div
    style={style}
    className="absolute overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
  >
    <div className="flex items-start gap-3">
      <div className="h-8 w-8 shrink-0 rounded-full bg-gray-200 dark:bg-slate-700" />
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <Bar className="w-4/5" />
        <Bar className="w-3/5" />
        <Bar className="w-2/5" />
      </div>
    </div>
    <div className="pointer-events-none absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/5" />
  </div>
);

const TimelineSkeleton = () => {
  const timeFormat = useTimeFormat();
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const minuteY = (minute) => (minute / 60) * HOUR_PX;

  return (
    <div className="min-h-0 flex-1 overflow-hidden" aria-hidden="true">
      <div
        className="relative"
        style={{
          height: 24 * HOUR_PX,
          marginTop: 8 - FIRST_VISIBLE_HOUR * HOUR_PX,
        }}
      >
        <div
          style={{ left: RAIL_LEFT }}
          className="absolute inset-y-0 border-l border-gray-300 dark:border-slate-700"
        />
        {hours.map((hour) => (
          <div
            key={hour}
            style={{ top: hour * HOUR_PX }}
            className="absolute inset-x-0 flex -translate-y-1/2 items-center"
          >
            <span
              style={{ width: RAIL_LEFT }}
              className="shrink-0 truncate pr-2 text-right text-[11px] leading-[14px] text-gray-500 dark:text-slate-400"
            >
              {formatEventDateTime(dayjs().startOf("day").hour(hour).toDate(), timeFormat).time}
            </span>
            <span className="flex-1 border-t border-dotted border-gray-300 dark:border-slate-700" />
          </div>
        ))}

        {PLACEHOLDERS.map(([start, end, column, columns], index) => {
          const gaps = (columns - 1) * COLUMN_GAP;
          const area = `100% - ${RAIL_LEFT + DRAG_GUTTER}px`;

          return (
            <PlaceholderBlock
              key={index}
              style={{
                top: minuteY(start),
                height: Math.max(minuteY(end - start) - CARD_GAP, MIN_BLOCK_PX),
                // The block area runs from the rail to the drag gutter.
                left: `calc(${RAIL_LEFT}px + (${area}) / ${columns} * ${column} + ${column * COLUMN_GAP}px)`,
                width: `calc((${area} - ${gaps}px) / ${columns})`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export default TimelineSkeleton;
