import dayjs from "dayjs";
import { motion } from "framer-motion";

import useTimeFormat from "../../../../hooks/useTimeFormat";
import useTimelinePrefs from "../../../../hooks/useTimelinePrefs";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import { HOUR_PX_BY_ZOOM } from "../../../Setting/Appearance/timelinePrefs";
import { CARD_GAP, COLUMN_GAP, DRAG_GUTTER, RAIL_LEFT } from "./timelineLayout";

// The loading state of the day timeline: the real hour grid straight away (its
// labels don't depend on any data) with placeholder cells where events will be.
// Shown scrolled to the working day, since a list of empty night hours would
// look like there's nothing there.
const FIRST_VISIBLE_HOUR = 8;

// Placeholder events: [start minute, end minute, column, columns]. A couple
// back to back, then two side by side, then a lone one — the shapes a real
// day has. Each is drawn exactly over its time, like a real cell.
const PLACEHOLDERS = [
  [8 * 60 + 30, 9 * 60 + 30, 0, 1],
  [9 * 60 + 30, 10 * 60, 0, 1],
  [10 * 60 + 30, 11 * 60 + 30, 0, 2],
  [10 * 60 + 45, 12 * 60, 1, 2],
  [13 * 60, 14 * 60, 0, 1],
  [15 * 60, 15 * 60 + 45, 0, 1],
];
// Below this height a placeholder shows only its title bar.
const TWO_BAR_PX = 40;

// One placeholder event: a soft, borderless block the size of the event, with
// a title bar and (when there's room) a shorter time bar. The blocks pulse
// gently, each a beat after the one before, so the day seems to breathe
// rather than flash.
const PlaceholderBlock = ({ style, index }) => (
  <div
    style={{ ...style, animationDelay: `${index * 150}ms` }}
    className="absolute animate-pulse overflow-hidden rounded-lg bg-gray-100 px-2.5 py-2 dark:bg-slate-800"
  >
    <div className="h-2 w-3/5 max-w-[160px] rounded-full bg-gray-200 dark:bg-slate-700" />
    {style.height >= TWO_BAR_PX && (
      <div className="mt-2 h-2 w-1/3 max-w-[88px] rounded-full bg-gray-200/70 dark:bg-slate-700/70" />
    )}
  </div>
);

const TimelineSkeleton = () => {
  const timeFormat = useTimeFormat();
  // Drawn at the timeline's own zoom, so nothing jumps when it loads.
  const hourPx = HOUR_PX_BY_ZOOM[useTimelinePrefs().zoom];
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const minuteY = (minute) => (minute / 60) * hourPx;

  return (
    <div className="min-h-0 flex-1 overflow-hidden" aria-hidden="true">
      <div
        className="relative"
        style={{
          height: 24 * hourPx,
          marginTop: 8 - FIRST_VISIBLE_HOUR * hourPx,
        }}
      >
        <div
          style={{ left: RAIL_LEFT }}
          className="absolute inset-y-0 border-l border-gray-300 dark:border-slate-700"
        />
        {hours.map((hour) => (
          <div
            key={hour}
            style={{ top: hour * hourPx }}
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

        {/* Faded in after a moment, so a quick load never flashes them. */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          className="absolute inset-0"
        >
          {PLACEHOLDERS.map(([start, end, column, columns], index) => {
            // Same geometry as the real cells: the lane runs from the rail to
            // the drag gutter, split into equal columns COLUMN_GAP apart.
            const lane = `100% - ${RAIL_LEFT + DRAG_GUTTER}px`;
            const columnWidth = `((${lane} - ${(columns - 1) * COLUMN_GAP}px) / ${columns})`;

            return (
              <PlaceholderBlock
                key={index}
                index={index}
                style={{
                  top: minuteY(start),
                  height: minuteY(end - start) - CARD_GAP,
                  left: `calc(${RAIL_LEFT}px + ${columnWidth} * ${column} + ${column * COLUMN_GAP}px)`,
                  width: `calc(${columnWidth})`,
                }}
              />
            );
          })}
        </motion.div>
      </div>
    </div>
  );
};

export default TimelineSkeleton;
