import HolidayIcon from "../../../../assets/icons/HolidayIcon";
import { openHolidays } from "../../../Holidays/HolidaysSheet";
import useAccentClasses from "../../../common/useAccentClasses";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";
import { getCalendarDisplayName } from "../../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../../i18n";
import { formatDurationShort } from "../../../../utils/timeFormat";
import { fill } from "../../../CreateEvent/repeatLabels";
import { pointMenuHandler } from "../CalendarEventCard/EventCardDetail/parts/eventMenuRequest";
import { getSelectionKey } from "./useEventSelection";
import { getCalendarColor, HATCH_CLASS, useEventLook } from "./timelineEventLook";
import { RAIL_LEFT } from "./timelineLayout";

// Everything drawn on the timeline besides the events themselves. Each piece
// takes the grid's geometry (`geo`, built in TimelineDay): `yAt(minute)` for
// a minute of the day → y (already mirrored when the day runs upwards),
// `perMinute`, and each day column's horizontal extent as `laneOf(i)`
// ({ left, right } in px from the grid's edges, the cards' lane) and
// `columnOf(i)` (the whole column, gutter included).

// A block from minute `from` to `to` of a day, whichever way the day runs.
const verticalBox = (geo, from, to) => {
  const y1 = geo.yAt(from);
  const y2 = geo.yAt(to);
  return { top: Math.min(y1, y2), height: Math.abs(y2 - y1) };
};

// The day names over the columns when several days are shown side by side.
// Clicking one makes it the selected day. The margin under it leaves room for
// the top half of the first hour's label, which is centered on its line.
export const DayHeaders = ({ columns, geo, now, onSelectDay }) => {
  const { language } = useTranslation();
  const accent = useAccentClasses();

  return (
    <div className="sticky top-0 z-[15] mb-2 flex h-8 items-stretch border-b border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <span style={{ width: RAIL_LEFT }} className="shrink-0" />
      {columns.map((column) => {
        const isToday = column.date.isSame(now, "day");
        const weekday = new Intl.DateTimeFormat(language, { weekday: "short" }).format(
          column.date.toDate(),
        );

        return (
          <button
            key={column.key}
            type="button"
            style={{ width: geo.columnWidth }}
            onClick={() => onSelectDay(column.index)}
            className={`flex min-w-0 items-center justify-center gap-1 rounded-md text-[11px] ${accent.focus} ${
              column.index === 0 ? "font-semibold text-gray-900 dark:text-slate-50" : "text-gray-600 dark:text-slate-300"
            } hover:bg-gray-50 dark:hover:bg-slate-800`}
          >
            <span className="truncate">{weekday}</span>
            <span
              className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 tabular-nums ${
                isToday ? `${accent.fill} font-semibold text-white` : ""
              }`}
            >
              {column.date.date()}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// An all-day event in the timeline: a slim block drawn like the timed ones
// (same colors, title styling and RSVP looks), opening its card in the popup.
// `showIcon` adds the provider icon wide cells carry, when there's room.
export const AllDayChip = ({ event, now, onOpen, onContextMenu, showIcon = false }) => {
  const { t } = useTranslation();
  const look = useEventLook(event, now);

  return (
    <button
      type="button"
      onClick={onOpen}
      onContextMenu={onContextMenu}
      style={look.style}
      className={`relative flex w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-md border border-l-4 px-1.5 py-1 text-left ${look.className}`}
    >
      {look.isHatched && <span className={HATCH_CLASS} />}
      {showIcon && (
        <span className="relative flex">
          <ProviderIcon provider={event.provider} />
        </span>
      )}
      <span className={`relative min-w-0 truncate ${look.titleClassName}`}>
        {event.summary || t("noTitle")}
      </span>
    </button>
  );
};

// A public holiday in the "All day" row: shaped like an all-day event, in
// amber. Its name wraps rather than being cut off, so a long one is readable
// even in a narrow day column. Tapping it lists the month's holidays.
export const HolidayChip = ({ holiday }) => {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={openHolidays}
      className="flex w-full min-w-0 items-start gap-1.5 rounded-md border border-l-4 border-amber-200 text-left transition hover:brightness-[0.97] dark:hover:brightness-110 border-l-amber-400 bg-amber-50 px-1.5 py-1 text-xs font-medium leading-4 text-amber-800 dark:border-amber-500/30 dark:border-l-amber-400 dark:bg-amber-500/10 dark:text-amber-200">
      <HolidayIcon width={13} height={13} className="mt-px shrink-0" aria-hidden="true" />
      <span className="sr-only">{t("holiday")}: </span>
      <span className="min-w-0 break-words hyphens-auto">{holiday.summary || t("noTitle")}</span>
    </button>
  );
};

// All-day events when several days are shown: a compact chip per event, in
// its day's column. Clicking one opens its card in the popup.
export const AllDayColumns = ({ columns, geo, now, onOpenEvent, onEventMenu }) => {
  const { t } = useTranslation();
  if (!columns.some((column) => column.allDay.length || column.holidays.length)) return null;

  return (
    <div className="flex pb-2 pt-1">
      <span
        style={{ width: RAIL_LEFT }}
        className="shrink-0 truncate pr-2 pt-0.5 text-right text-[11px] leading-[14px] text-gray-500 dark:text-slate-400"
      >
        {t("allDay")}
      </span>
      {columns.map((column) => (
        <div
          key={column.key}
          style={{ width: geo.columnWidth }}
          className="min-w-0 space-y-1 border-l border-gray-300 px-1 dark:border-slate-700"
        >
          {column.holidays.map((holiday) => (
            <HolidayChip key={holiday.id} holiday={holiday} />
          ))}
          {column.allDay.map((event) => (
            <AllDayChip
              key={getSelectionKey(event)}
              event={event}
              now={now}
              onOpen={() => onOpenEvent(event.id)}
              onContextMenu={pointMenuHandler((point) => onEventMenu(event, point))}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

// In "color by calendar" mode: which color is which calendar, for the
// calendars that have events in view.
export const CalendarLegend = ({ events }) => {
  const { t } = useTranslation();
  const calendars = new Map();
  events.forEach((event) => {
    const key = event.provider === "zoom" ? "zoom" : `${event.provider}:${event.accountId}:${event.calendarId}`;
    if (calendars.has(key)) return;
    const name =
      event.provider === "zoom"
        ? "Zoom"
        : getCalendarDisplayName({ summary: event.calendarName || "", primary: !event.calendarName }, t) ||
          t("primaryCalendar");
    calendars.set(key, { key, name, color: getCalendarColor(event) });
  });
  if (calendars.size < 1) return null;

  return (
    <ul
      aria-label={t("calendarsLegend")}
      className="flex flex-wrap gap-x-3 gap-y-1 pb-2"
      style={{ paddingLeft: RAIL_LEFT }}
    >
      {[...calendars.values()].map((calendar) => (
        <li
          key={calendar.key}
          className="flex min-w-0 max-w-full items-center gap-1.5 text-[10px] font-medium text-gray-600 dark:text-slate-300"
        >
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: calendar.color }} />
          <span className="truncate">{calendar.name}</span>
        </li>
      ))}
    </ul>
  );
};

// The hours outside the working day, shaded in every column.
export const WorkingHoursShade = ({ columns, geo, workingHours }) => {
  if (!workingHours.enabled) return null;
  const ranges = [
    [0, workingHours.start * 60],
    [workingHours.end * 60, 1440],
  ].filter(([from, to]) => to > from);

  return columns.flatMap((column) =>
    ranges.map(([from, to]) => {
      const { left, right } = geo.columnOf(column.index);
      return (
        <div
          key={`${column.key}-${from}`}
          aria-hidden="true"
          style={{ ...verticalBox(geo, from, to), left, right }}
          className="pointer-events-none absolute bg-gray-100/70 dark:bg-slate-800/50"
        />
      );
    }),
  );
};

// Prep time before each event: a hatched strip `bufferMinutes` tall right
// above it (under the cards, so it only shows where that time is free).
export const BufferStrips = ({ columns, geo, bufferMinutes }) => {
  if (!bufferMinutes) return null;

  return columns.flatMap((column) =>
    column.busySpans.map((span) => {
      const from = Math.max(span.start - bufferMinutes, 0);
      if (from >= span.start) return null;
      const { left, right } = geo.laneOf(column.index);
      return (
        <div
          key={`${column.key}-${span.id}`}
          aria-hidden="true"
          style={{ ...verticalBox(geo, from, span.start), left, right }}
          className="pointer-events-none absolute rounded-sm bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgba(100,116,139,0.18)_4px_8px)] dark:bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgba(148,163,184,0.16)_4px_8px)]"
        />
      );
    }),
  );
};

// A mark in the gutter beside each event that starts with less than the
// buffer free before it.
export const NoBreakFlags = ({ columns, geo }) => {
  const { t } = useTranslation();

  return columns.flatMap((column) =>
    column.noBreakSpans.map((span) => {
      const { right } = geo.columnOf(column.index);
      return (
        <span
          key={`${column.key}-${span.id}`}
          role="img"
          aria-label={`${t("noBreakBefore")}: ${span.event.summary || t("noTitle")}`}
          title={t("noBreakBefore")}
          style={{ top: geo.yAt(span.start), right: right + geo.gutter / 2 }}
          className="absolute z-[2] flex h-3.5 w-3.5 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full bg-amber-400 text-[9px] font-bold leading-none text-amber-950 shadow-sm ring-2 ring-white dark:ring-slate-900"
        >
          !
        </span>
      );
    }),
  );
};

// "1h 30m free" in each worthwhile stretch of free time, placed in the part
// of it no card covers (`gap.open`); clicking it starts an event there (that
// part, up to an hour).
export const FreeGaps = ({ columns, geo, onCreate }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();

  return columns.flatMap((column) =>
    column.freeGaps.map((gap) => {
      const box = verticalBox(geo, gap.open.start, gap.open.end);
      if (box.height < 22) return null;
      const { left, right } = geo.laneOf(column.index);
      const label = fill(t("freeTime"), { duration: formatDurationShort(gap.end - gap.start) });

      return (
        <div
          key={`${column.key}-${gap.start}`}
          style={{ top: box.top + box.height / 2, left, right }}
          className="pointer-events-none absolute z-[1] flex -translate-y-1/2 justify-center [[data-dragging]_&]:hidden"
        >
          <button
            type="button"
            title={t("freeTimeCreate")}
            onClick={() =>
              onCreate(column.index, gap.open.start, Math.min(gap.open.end, gap.open.start + 60))
            }
            className={`pointer-events-auto max-w-full truncate rounded-full border border-dashed border-gray-300 bg-white/80 px-2 py-0.5 text-[10px] font-medium text-gray-500 transition-colors hover:border-solid dark:border-slate-600 dark:bg-slate-900/80 dark:text-slate-400 ${accent.focus} hover:text-gray-800 dark:hover:text-slate-100`}
          >
            {label}
          </button>
        </div>
      );
    }),
  );
};
