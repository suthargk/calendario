import useAccentClasses from "./useAccentClasses";

const PX_PER_HOUR = 44;
const MIN_HOURS = 6;
const BLOCK_MIN_HEIGHT = 18;
const TOP_OFFSET = 10;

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

// The start day as a vertical hour grid: existing events in red, the event
// being created in the accent color on top, so an overlap is visible at a
// glance.
const DayTimeline = ({ agenda, newEvent, nowMin, language, timeFormat }) => {
  const accent = useAccentClasses();
  const { low, high } = getRange(agenda, newEvent);
  const top = (minutes) => ((minutes - low * 60) / 60) * PX_PER_HOUR + TOP_OFFSET;
  const overlapsNew = (item) =>
    item.startMin < newEvent.endMin && item.endMin > newEvent.startMin;
  const hasOverlap = agenda.some(overlapsNew);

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
        {agenda.map((item) => (
          <div
            key={item.id}
            className="absolute left-0 overflow-hidden rounded-lg border-l-[3px] border-red-400 bg-red-100 px-2 py-0.5 text-[11px] text-red-800 dark:bg-red-500/20 dark:text-red-200"
            style={{
              // An event that collides with the new one takes the left half
              // and the new one the right, so both titles stay readable.
              width: overlapsNew(item) ? "calc(50% - 2px)" : "100%",
              top: top(item.startMin),
              height: Math.max(BLOCK_MIN_HEIGHT, top(item.endMin) - top(item.startMin)),
            }}
          >
            <span className="block truncate font-medium">{item.title}</span>
          </div>
        ))}

        <div
          data-testid="preview-new-event"
          className={`absolute right-0 overflow-hidden rounded-lg border px-2 py-0.5 text-[11px] font-medium shadow-sm ${accent.soft} ${accent.text} ${accent.border}`}
          style={{
            width: hasOverlap ? "calc(50% - 2px)" : "100%",
            top: top(newEvent.startMin),
            height: Math.max(BLOCK_MIN_HEIGHT, top(newEvent.endMin) - top(newEvent.startMin)),
          }}
        >
          <span className="block truncate">{newEvent.title}</span>
          <span className="block truncate font-normal opacity-80">{newEvent.label}</span>
        </div>
      </div>
    </div>
  );
};

export default DayTimeline;
