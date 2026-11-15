import { formatMinutesAsTime } from "../formatters";
import useAccentClasses from "../../common/useAccentClasses";

const PX_PER_HOUR = 44;
const MIN_HOURS = 6;
const BLOCK_MIN_HEIGHT = 18;
const TOP_OFFSET = 10;
const COLUMN_GAP_PX = 3;
const NEW_EVENT_ID = "__new-event__";

const formatHour = (hour, language, timeFormat) =>
  new Intl.DateTimeFormat(language, {
    hour: "numeric",
    hour12: timeFormat !== "24",
  }).format(new Date(2000, 0, 1, hour));

const getRange = (agenda, newEvent) => {
  const starts = [newEvent.startMin, ...agenda.map((item) => item.startMin)];
  const ends = [newEvent.endMin, ...agenda.map((item) => item.endMin)];

  let low = Math.max(0, Math.floor((Math.min(...starts) - 60) / 60));
  let high = Math.min(24, Math.ceil((Math.max(...ends) + 60) / 60));
  while (high - low < MIN_HOURS) {
    if (high < 24) high += 1;
    else if (low > 0) low -= 1;
    else break;
  }
  return { low, high };
};

// Packs every block on the day (existing events plus the one being created)
// into as few side-by-side columns as their overlaps actually require — the
// standard "meeting rooms" column-assignment sweep. Without this, any two
// existing events that overlap each other (not just the new one) would both
// render at the same position and their titles would sit on top of each
// other, illegibly.
const layoutColumns = (items) => {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const placed = [];
  let columnEnds = [];
  let clusterStart = 0;
  let clusterEnd = -Infinity;

  // Once every column emptied out before this item starts, nothing further
  // can share width with what came before — settle the column count for the
  // cluster that just closed.
  const closeCluster = (from, to) => {
    const columnCount = columnEnds.length;
    for (let i = from; i < to; i += 1) placed[i].columnCount = columnCount;
  };

  sorted.forEach((item) => {
    if (item.startMin >= clusterEnd) {
      closeCluster(clusterStart, placed.length);
      columnEnds = [];
      clusterStart = placed.length;
      clusterEnd = -Infinity;
    }

    let column = columnEnds.findIndex((end) => end <= item.startMin);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(item.endMin);
    } else {
      columnEnds[column] = item.endMin;
    }

    placed.push({ item, column, columnCount: 0 });
    clusterEnd = Math.max(clusterEnd, item.endMin);
  });
  closeCluster(clusterStart, placed.length);

  return placed;
};

// The start day as a vertical hour grid: existing events in red, the event
// being created in the accent color on top, so an overlap is visible at a
// glance. Overlapping blocks split the row into as many columns as they
// need, instead of only ever splitting in two.
const DayTimeline = ({ agenda, newEvent, nowMin, language, timeFormat }) => {
  const accent = useAccentClasses();
  const { low, high } = getRange(agenda, newEvent);
  const top = (minutes) => ((minutes - low * 60) / 60) * PX_PER_HOUR + TOP_OFFSET;

  const placements = layoutColumns([
    ...agenda.map((item) => ({ ...item, isNew: false })),
    { ...newEvent, id: NEW_EVENT_ID, isNew: true },
  ]);

  return (
    <div
      className="relative overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800"
      style={{ height: (high - low) * PX_PER_HOUR + TOP_OFFSET * 2 }}
    >
      {Array.from({ length: high - low }, (_, index) => (
        <div
          key={index}
          className="absolute inset-x-0 flex border-t border-gray-100 dark:border-white/5"
          style={{ top: index * PX_PER_HOUR + TOP_OFFSET }}
        >
          <span className="w-14 shrink-0 -translate-y-2 pl-3 text-[11px] text-gray-400 dark:text-slate-500">
            {formatHour(low + index, language, timeFormat)}
          </span>
        </div>
      ))}

      {nowMin !== null && nowMin >= low * 60 && nowMin <= high * 60 && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 z-10 flex items-center"
          style={{ top: top(nowMin) }}
        >
          <span className={`ml-[52px] h-2 w-2 -translate-y-px rounded-full ${accent.fill}`} />
          <span className={`h-px flex-1 ${accent.fill}`} />
        </div>
      )}

      <div className="absolute inset-y-0 left-14 right-2">
        {placements.map(({ item, column, columnCount }) => {
          const widthPct = 100 / columnCount;
          const gap = ((columnCount - 1) * COLUMN_GAP_PX) / columnCount;
          // A block can be too narrow (several overlapping events) or too
          // short to show its time, so the full title and range are always
          // available on hover.
          const timeRange = `${formatMinutesAsTime(item.startMin, language, timeFormat)} – ${formatMinutesAsTime(item.endMin, language, timeFormat)}`;
          return (
            <div
              key={item.id}
              title={`${item.title} · ${timeRange}`}
              data-testid={item.isNew ? "preview-new-event" : undefined}
              className={
                item.isNew
                  ? `absolute overflow-hidden rounded-lg border px-2 py-0.5 text-[11px] font-medium shadow-sm ${accent.soft} ${accent.text} ${accent.border}`
                  : item.isGuest
                    ? // A guest's busy time: theirs, not a clash with your own calendar.
                      "absolute overflow-hidden rounded-lg border-l-[3px] border-gray-400 bg-gray-100 bg-[repeating-linear-gradient(135deg,transparent,transparent_4px,rgba(148,163,184,0.18)_4px,rgba(148,163,184,0.18)_8px)] px-2 py-0.5 text-[11px] text-gray-700 dark:border-slate-500 dark:bg-slate-700/60 dark:text-slate-200"
                    : "absolute overflow-hidden rounded-lg border-l-[3px] border-red-400 bg-red-100 px-2 py-0.5 text-[11px] text-red-800 dark:bg-red-500/20 dark:text-red-200"
              }
              style={{
                left: `calc(${(column * 100) / columnCount}% + ${(column * gap) / (columnCount - 1 || 1)}px)`,
                width: `calc(${widthPct}% - ${gap}px)`,
                top: top(item.startMin),
                height: Math.max(BLOCK_MIN_HEIGHT, top(item.endMin) - top(item.startMin)),
                zIndex: item.isNew ? 2 : 1,
              }}
            >
              <span className="block truncate font-medium">{item.title}</span>
              {item.isNew && (
                <span className="block truncate font-normal opacity-80">{item.label}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DayTimeline;
