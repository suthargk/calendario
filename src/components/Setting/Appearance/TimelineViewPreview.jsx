import { AnimatePresence, motion } from "framer-motion";

import useTimeFormat from "../../../hooks/useTimeFormat";
import { useTranslation } from "../../../i18n";
import ProviderIcon from "../../CalendarEvents/CalendarTabSection/CalendarEventCard/parts/ProviderIcon";
import useAccentClasses from "../../common/useAccentClasses";

// Geometry of the mock day (px): the timeline runs at HOUR_PX per hour from
// 16:30, so a time's offset is (minutes since then) / 60 * HOUR_PX.
const HOUR_PX = 52;
const WINDOW_START = 16 * 60 + 30;
const RAIL_LEFT = 56;
const yOf = (hour, minute) => ((hour * 60 + minute - WINDOW_START) / 60) * HOUR_PX;

const formatTime = (hour, minute, format) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: format !== "24",
  }).format(new Date(2000, 0, 1, hour, minute));

const CARD =
  "rounded-md border border-l-[3px] border-gray-200 border-l-green-500 bg-white px-2 py-1.5 dark:border-slate-700 dark:border-l-green-500 dark:bg-slate-800";

const MockCard = ({ title, time, style }) => (
  <div style={style} className={`absolute overflow-hidden ${CARD}`}>
    <ProviderIcon provider="google" size={12} />
    <p className="mt-1 truncate text-[11px] font-medium text-gray-900 dark:text-slate-50">
      {title}
    </p>
    <p className="truncate text-[10px] text-gray-500 dark:text-slate-400">{time}</p>
  </div>
);

// Timeline mock: hour grid, two overlapping events at their real times and a
// "Now" line, like the real thing (the second event sits beside the first).
const TimelineMock = ({ format }) => {
  const { t } = useTranslation();
  const hours = [17, 18, 19, 20];

  return (
    <div className="relative h-[200px]">
      <div
        style={{ left: RAIL_LEFT }}
        className="absolute inset-y-0 border-l border-gray-300 dark:border-slate-700"
      />
      {hours.map((hour) => (
        <div
          key={hour}
          style={{ top: yOf(hour, 0) }}
          className="absolute inset-x-0 flex -translate-y-1/2 items-center"
        >
          <span
            style={{ width: RAIL_LEFT }}
            className={`shrink-0 whitespace-nowrap pr-2 text-right text-[10px] tabular-nums ${
              hour === 18
                ? "font-semibold text-gray-900 dark:text-slate-50"
                : "text-gray-500 dark:text-slate-400"
            }`}
          >
            {formatTime(hour, 0, format)}
          </span>
          <span className="flex-1 border-t border-dotted border-gray-300 dark:border-slate-700" />
        </div>
      ))}

      <MockCard
        title={t("sampleEventDesignReview")}
        time={`${formatTime(16, 45, format)} – ${formatTime(19, 15, format)}`}
        style={{
          top: yOf(16, 45),
          height: yOf(19, 15) - yOf(16, 45),
          left: RAIL_LEFT,
          width: "42%",
        }}
      />
      <MockCard
        title={t("sampleEventClientSync")}
        time={`${formatTime(17, 0, format)} – ${formatTime(18, 30, format)}`}
        style={{
          top: yOf(17, 0),
          height: yOf(18, 30) - yOf(17, 0),
          left: `calc(${RAIL_LEFT}px + 46%)`,
          width: "36%",
        }}
      />

      <div
        style={{ top: yOf(18, 8), left: RAIL_LEFT }}
        className="absolute right-0 flex -translate-y-1/2 items-center"
      >
        <span className="-ml-[4px] h-2 w-2 shrink-0 rounded-full bg-rose-500" />
        <span className="h-px flex-1 bg-rose-500" />
        <span className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-medium leading-none text-white">
          {t("now")} • {formatTime(18, 8, format)}
        </span>
      </div>
    </div>
  );
};

const Chip = ({ children }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700 dark:bg-slate-700 dark:text-slate-200">
    <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
    {children}
  </span>
);

const ListCard = ({ badge, remaining, progress, title, time, calendar }) => (
  <div className="space-y-1 rounded-lg border border-gray-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
    {progress !== undefined ? (
      <>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-green-500 px-1.5 py-0.5 text-[9px] font-medium uppercase leading-none tracking-wide text-white">
            {badge}
          </span>
          <span className="text-[10px] text-green-600 dark:text-green-400">{remaining}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
            <div className="h-full rounded-full bg-green-500" style={{ width: `${progress}%` }} />
          </div>
          <span className="text-[10px] tabular-nums text-green-600 dark:text-green-400">
            {progress}%
          </span>
        </div>
      </>
    ) : (
      <span className="inline-flex rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-medium leading-none text-white">
        {remaining}
      </span>
    )}
    <div className="flex items-start gap-2">
      <ProviderIcon provider="google" size={16} />
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-gray-900 dark:text-slate-50">{title}</p>
        <p className="text-[10px] tabular-nums text-gray-500 dark:text-slate-400">{time}</p>
      </div>
    </div>
    <Chip>{calendar}</Chip>
  </div>
);

// Plain-list mock: two events in progress (with their progress bars) and one
// still to come, clipped by the box like a list that scrolls on.
const ListMock = ({ format }) => {
  const { t } = useTranslation();
  const calendar = t("primaryCalendar");

  return (
    <div className="h-[200px] space-y-2 overflow-hidden">
      <ListCard
        badge={t("now")}
        remaining={`${t("endsIn")} 1h 6m`}
        progress={56}
        title={t("sampleEventDesignReview")}
        time={`${formatTime(16, 45, format)} – ${formatTime(19, 15, format)}`}
        calendar={calendar}
      />
      <ListCard
        badge={t("now")}
        remaining={`${t("endsIn")} 21m`}
        progress={77}
        title={t("sampleEventClientSync")}
        time={`${formatTime(17, 0, format)} – ${formatTime(18, 30, format)}`}
        calendar={calendar}
      />
      <ListCard
        remaining={`${t("startsIn")} 3h 6m`}
        title={t("sampleEventStandup")}
        time={`${formatTime(21, 15, format)} – ${formatTime(21, 45, format)}`}
        calendar={calendar}
      />
    </div>
  );
};

const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
);

// Decorative mock-up of what the "Timeline view" switch changes, with a note
// on how events are laid out in each. `enabled` mirrors the switch above.
const TimelineViewPreview = ({ enabled }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const format = useTimeFormat();

  return (
    <div className="space-y-2">
      <div
        aria-hidden="true"
        className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-900/60"
      >
        <span
          className={`mb-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ${
            enabled
              ? `${accent.soft} ${accent.text}`
              : "bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-slate-300"
          }`}
        >
          {t("preview")}: {enabled ? t("timelineView") : t("listView")}
        </span>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={enabled ? "timeline" : "list"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {enabled ? <TimelineMock format={format} /> : <ListMock format={format} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
        <span className={accent.text}>
          <InfoIcon />
        </span>
        <p>{enabled ? t("timelineViewInfoOn") : t("timelineViewInfoOff")}</p>
      </div>
    </div>
  );
};

export default TimelineViewPreview;
