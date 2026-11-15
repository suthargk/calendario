import { useMemo, useState } from "react";

import dayjs from "dayjs";

import CopyIcon from "../../assets/icons/CopyIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import { useTranslation } from "../../i18n";
import { fill } from "../CreateEvent/repeatLabels";
import { formatDurationShort } from "../../utils/timeFormat";
import Checkbox from "../common/Checkbox";
import useAccentClasses from "../common/useAccentClasses";
import useCopyState from "./useCopyState";
import { formatFreeTimes, formatTime, formatTimeRange, freeTimesByDay } from "./logic/availability";

const DURATIONS = [
  { minutes: 30, key: "duration30m" },
  { minutes: 60, key: "duration1h" },
  { minutes: 120, key: "duration2h" },
];

const dayKeyOf = (date) => date.format("YYYY-MM-DD");
const minutesOf = (window) => window.end.diff(window.start, "minute");

// The working day as a track, its free stretches filled in.
const FreeBar = ({ date, windows, workingHours }) => {
  const accent = useAccentClasses();
  const dayStart = date.hour(workingHours.start).minute(0);
  const length = (workingHours.end - workingHours.start) * 60;
  const percent = (minutes) => `${Math.min(100, Math.max(0, (minutes / length) * 100))}%`;

  return (
    <div aria-hidden="true" className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
      {windows.map((window) => (
        <span
          key={window.start.valueOf()}
          className={`absolute inset-y-0 rounded-full ${accent.fill}`}
          style={{ left: percent(window.start.diff(dayStart, "minute")), width: percent(minutesOf(window)) }}
        />
      ))}
    </div>
  );
};

// Free stretches from now to the end of `to` (a week), inside working hours,
// listed and ready to copy for someone else to pick from.
const ShareFreeTimes = ({ events, from, to, workingHours }) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const accent = useAccentClasses();
  const [minMinutes, setMinMinutes] = useState(30);
  const [copyState, copy] = useCopyState();

  // Days left out of the copied text (ticked off in the list).
  const [skipped, setSkipped] = useState(() => new Set());

  const days = useMemo(
    () => freeTimesByDay(events, { from, to, workingHours, minMinutes }),
    [events, from, to, workingHours, minMinutes],
  );
  const included = days.filter((day) => !skipped.has(dayKeyOf(day.date)));
  const text = formatFreeTimes(included, { locale: language, timeFormat, intro: t("shareFreeIntro") });
  const hour = (value) => formatTime(dayjs().hour(value).minute(0), { locale: language, timeFormat });
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short" });
  const dayLong = new Intl.DateTimeFormat(language, { weekday: "long", month: "long", day: "numeric" });
  const toggle = (key, include) =>
    setSkipped((previous) => {
      const next = new Set(previous);
      if (include) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-slate-700/60 dark:bg-slate-800/60">
      <div>
        <h3 className="text-[14px] font-semibold text-gray-900 dark:text-slate-50">{t("shareFreeTitle")}</h3>
        <p className="mt-0.5 text-[12px] leading-snug text-gray-500 dark:text-slate-400">{t("shareFreeHint")}</p>
      </div>

      <div className="flex items-center gap-2">
        <span className="shrink-0 text-[12px] text-gray-500 dark:text-slate-400">{t("shareFreeAtLeast")}</span>
        <div
          role="radiogroup"
          aria-label={t("shareFreeAtLeast")}
          className="flex flex-1 rounded-lg bg-gray-100 p-0.5 dark:bg-slate-900/60"
        >
          {DURATIONS.map((option) => {
            const selected = option.minutes === minMinutes;
            return (
              <button
                key={option.minutes}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setMinMinutes(option.minutes)}
                className={`h-7 flex-1 rounded-md text-[12px] font-medium transition-colors ${accent.focus} ${
                  selected
                    ? "bg-white text-gray-900 shadow-sm dark:bg-slate-700 dark:text-slate-50"
                    : "text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {t(option.key)}
              </button>
            );
          })}
        </div>
      </div>

      {days.length ? (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 dark:divide-slate-700/60 dark:border-slate-700/60">
          {days.map(({ date, windows }) => {
            const key = dayKeyOf(date);
            const isIncluded = !skipped.has(key);
            const isToday = date.isSame(dayjs(), "day");
            return (
              <li key={key}>
                {/* The whole row toggles the day in or out of the copy. */}
                <label
                  className={`flex cursor-pointer items-start gap-2.5 px-3 py-2.5 transition-opacity hover:bg-gray-50 dark:hover:bg-slate-700/30 ${
                    isIncluded ? "" : "opacity-50"
                  }`}
                >
                  <Checkbox className="mt-1" checked={isIncluded} label={dayLong.format(date.toDate())} onChange={(include) => toggle(key, include)} />
                  <span className="flex w-8 shrink-0 flex-col items-center leading-none">
                    <span className={`text-[10.5px] font-semibold uppercase ${isToday ? accent.text : "text-gray-500 dark:text-slate-400"}`}>
                      {weekday.format(date.toDate())}
                    </span>
                    <span className={`mt-1 text-[17px] font-semibold tabular-nums ${isToday ? accent.text : "text-gray-900 dark:text-slate-50"}`}>
                      {date.date()}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 space-y-1.5">
                    <span className="flex items-center gap-2 pt-1">
                      <FreeBar date={date} windows={windows} workingHours={workingHours} />
                      <span className="shrink-0 text-[11px] font-medium tabular-nums text-gray-500 dark:text-slate-400">
                        {formatDurationShort(windows.reduce((sum, window) => sum + minutesOf(window), 0))}
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {windows.map((window) => (
                        <span
                          key={window.start.valueOf()}
                          className={`rounded-md px-1.5 py-0.5 text-[11.5px] font-medium tabular-nums ${accent.soft} ${accent.text}`}
                        >
                          {formatTimeRange(window.start, window.end, { locale: language, timeFormat })}
                        </span>
                      ))}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl bg-gray-50 px-3 py-4 text-center text-[12.5px] text-gray-500 dark:bg-slate-900/40 dark:text-slate-400">
          {t("shareFreeNone")}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="button"
          disabled={!included.length}
          onClick={() => copy(text)}
          className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold disabled:opacity-40 ${accent.solid} ${accent.focus}`}
        >
          <CopyIcon width={14} height={14} aria-hidden="true" />
          {copyState === "copied" ? t("shareFreeCopied") : t("shareFreeCopy")}
        </button>
        {copyState === "failed" && (
          <p role="alert" className="text-[12px] text-red-600 dark:text-red-400">
            {t("shareFreeCopyFailed")}
          </p>
        )}
        <p className="text-center text-[11px] leading-snug text-gray-400 dark:text-slate-500">
          {fill(t("shareFreeWorkingHours"), { from: hour(workingHours.start), to: hour(workingHours.end) })}
        </p>
      </div>
      <span role="status" className="sr-only">
        {copyState === "copied" ? t("shareFreeCopied") : ""}
      </span>
    </section>
  );
};

export default ShareFreeTimes;
