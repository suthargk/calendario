import dayjs from "dayjs";
import { motion } from "framer-motion";

import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import useTimelinePrefs from "../../../../hooks/useTimelinePrefs";
import { useTranslation } from "../../../../i18n";
import { formatEventDateTime } from "../../../../utils/timeFormat";
import useAccentClasses from "../../../common/useAccentClasses";
import { HOUR_PX_BY_ZOOM } from "../../../Setting/Appearance/timelinePrefs";
import { CARD_GAP, DRAG_GUTTER, RAIL_LEFT } from "./timelineLayout";

// The loading state of the day timeline: the real hour grid straight away (its
// labels don't depend on any data) with placeholder cells where events will be.
// Shown scrolled to the working day, since a list of empty night hours would
// look like there's nothing there.
const FIRST_VISIBLE_HOUR = 8;

// Placeholder events: [start minute, end minute, left, width, title width].
// left/width are fractions of the lane, so the blocks vary in width as well
// as height: a lone one, two staggered side by side, a long multi-hour one,
// a short one — the shapes a real day has. Each sits exactly over its time,
// like a real cell.
const PLACEHOLDERS = [
  [8 * 60 + 30, 9 * 60 + 30, 0, 0.92, "55%"],
  [10 * 60, 10 * 60 + 50, 0, 0.5, "62%"],
  [10 * 60 + 30, 11 * 60 + 20, 0.53, 0.47, "48%"],
  [11 * 60 + 45, 13 * 60 + 45, 0, 1, "42%"],
  [14 * 60 + 15, 14 * 60 + 45, 0, 0.7, "50%"],
  [15 * 60 + 30, 16 * 60 + 30, 0, 0.84, "38%"],
];
// Below this height a placeholder shows only its title bar.
const TWO_BAR_PX = 40;
// Each placeholder's sweep starts this long after the previous one's.
const SHIMMER_STAGGER_MS = 120;

// A low-contrast wash in the accent color with a soft highlight sweeping
// left to right across it. Everything skeletonized here is drawn with it.
const Shimmer = ({ style, delay = 0, className = "", children }) => {
  const accent = useAccentClasses();

  return (
    <div style={style} className={`absolute overflow-hidden ${className}`}>
      <div className={`absolute inset-0 opacity-[0.06] dark:opacity-[0.08] ${accent.fill}`} />
      {children}
      <div
        style={{ animationDelay: `${delay}ms` }}
        className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent motion-reduce:hidden dark:via-white/[0.05]"
      />
    </div>
  );
};

const Bar = ({ width, className = "" }) => (
  <div
    style={{ width }}
    className={`relative h-2 rounded-full bg-slate-400/20 dark:bg-slate-400/15 ${className}`}
  />
);

// One placeholder event: a soft, borderless block the size of the event, with
// a title bar and (when there's room) a shorter time bar.
const PlaceholderBlock = ({ style, titleWidth, index }) => (
  <Shimmer style={style} delay={index * SHIMMER_STAGGER_MS} className="rounded-[10px] px-2.5 py-2">
    <Bar width={titleWidth} className="max-w-[160px]" />
    {style.height >= TWO_BAR_PX && <Bar width="32%" className="mt-2 max-w-[88px]" />}
  </Shimmer>
);

// The geometry of the lane between the rail and the drag gutter, as CSS.
const LANE = `(100% - ${RAIL_LEFT + DRAG_GUTTER}px)`;

const PlaceholderEvents = ({ minuteY }) =>
  PLACEHOLDERS.map(([start, end, left, width, titleWidth], index) => (
    <PlaceholderBlock
      key={index}
      index={index}
      titleWidth={titleWidth}
      style={{
        top: minuteY(start),
        height: minuteY(end - start) - CARD_GAP,
        left: `calc(${RAIL_LEFT}px + ${LANE} * ${left})`,
        width: `calc(${LANE} * ${width})`,
      }}
    />
  ));

// For a day already known to have nothing on it (being re-fetched): no big
// blocks that would suggest events, just two faint rows and a quiet
// "Loading events…".
const MinimalPlaceholder = ({ minuteY }) => {
  const { t } = useTranslation();
  const row = (minute, width, index) => (
    <Shimmer
      key={index}
      delay={index * SHIMMER_STAGGER_MS}
      className="h-3 rounded-full"
      style={{
        top: minuteY(minute),
        left: `calc(${RAIL_LEFT + 12}px + ${LANE} * 0.04)`,
        width: `calc(${LANE} * ${width})`,
      }}
    />
  );

  return (
    <>
      <div aria-hidden="true">
        {row(FIRST_VISIBLE_HOUR * 60 + 15, 0.5, 0)}
        {row(FIRST_VISIBLE_HOUR * 60 + 35, 0.3, 1)}
      </div>
      <div
        role="status"
        style={{ top: minuteY(FIRST_VISIBLE_HOUR * 60 + 75), left: RAIL_LEFT, right: DRAG_GUTTER }}
        className="absolute flex items-center justify-center gap-2 text-xs text-gray-500 dark:text-slate-400"
      >
        <span aria-hidden="true" className="inline-flex">
          <SpinnerIcon className="h-3.5 w-3.5" />
        </span>
        {t("timelineLoadingEvents")}
      </div>
    </>
  );
};

// `isKnownEmpty`: the day's events are loaded already and there are none, so
// show the minimal variant instead of placeholder events.
const TimelineSkeleton = ({ isKnownEmpty = false }) => {
  const timeFormat = useTimeFormat();
  // Drawn at the timeline's own zoom, so nothing jumps when it loads.
  const hourPx = HOUR_PX_BY_ZOOM[useTimelinePrefs().zoom];
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const minuteY = (minute) => (minute / 60) * hourPx;

  return (
    <div className="min-h-0 flex-1 overflow-hidden">
      <div
        className="relative"
        style={{
          height: 24 * hourPx,
          marginTop: 8 - FIRST_VISIBLE_HOUR * hourPx,
        }}
      >
        {/* Only the events are skeletonized; the grid itself is real. */}
        <div aria-hidden="true">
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
        </div>

        {/* Faded in after a moment, so a quick load never flashes them. */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          className="absolute inset-0"
        >
          {isKnownEmpty ? (
            <MinimalPlaceholder minuteY={minuteY} />
          ) : (
            <div aria-hidden="true">
              <PlaceholderEvents minuteY={minuteY} />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default TimelineSkeleton;
