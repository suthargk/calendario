import { useEffect, useMemo, useState } from "react";

import dayjs from "dayjs";
import { useSelector } from "react-redux";

import NextChevron from "../../assets/icons/NextChevron";
import PrevChevron from "../../assets/icons/PrevChevron";
import useTimelinePrefs from "../../hooks/useTimelinePrefs";
import { useTranslation } from "../../i18n";
import { fetchEventsInRange } from "../../store/services";
import { dropCrossAccountDuplicates } from "../../utils/crossAccountDuplicates";
import { formatDurationShort } from "../../utils/timeFormat";
import { fill } from "../CreateEvent/repeatLabels";
import useAccentClasses from "../common/useAccentClasses";
import { weekInsights } from "./logic/insights";
import ShareFreeTimes from "./ShareFreeTimes";

const Stat = ({ value, label, hint }) => (
  <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 dark:border-slate-700/60 dark:bg-slate-800/60">
    <b className="block text-[18px] font-semibold tabular-nums text-gray-900 dark:text-slate-50">{value}</b>
    <span className="block text-[11.5px] text-gray-500 dark:text-slate-400">{label}</span>
    {hint && <span className="mt-0.5 block text-[10.5px] leading-snug text-gray-400 dark:text-slate-500">{hint}</span>}
  </div>
);

const Card = ({ title, children }) => (
  <section className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-slate-700/60 dark:bg-slate-800/60">
    {title && <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">{title}</h3>}
    {children}
  </section>
);

// Seven bars, one a day, scaled to the busiest one.
const DayChart = ({ days, busiest, language }) => {
  const accent = useAccentClasses();
  const max = Math.max(60, ...days.map((day) => day.minutes));
  const weekday = new Intl.DateTimeFormat(language, { weekday: "narrow" });
  const weekdayLong = new Intl.DateTimeFormat(language, { weekday: "long" });
  return (
    <div className="flex h-28 items-end gap-2" role="list">
      {days.map((day) => {
        const isBusiest = busiest && day.date.isSame(busiest.date, "day") && day.minutes > 0;
        return (
          <div key={day.date.format("YYYY-MM-DD")} role="listitem" className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] tabular-nums text-gray-500 dark:text-slate-400">{day.minutes ? formatDurationShort(day.minutes) : ""}</span>
            <div
              aria-label={`${weekdayLong.format(day.date.toDate())}: ${formatDurationShort(day.minutes)}`}
              className={`w-full rounded-md ${isBusiest ? accent.fill : "bg-gray-200 dark:bg-slate-600"}`}
              style={{ height: `${Math.max(4, (day.minutes / max) * 72)}px` }}
            />
            <span className={`text-[11px] ${day.date.isSame(dayjs(), "day") ? `font-semibold ${accent.text}` : "text-gray-500 dark:text-slate-400"}`}>
              {weekday.format(day.date.toDate())}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const weekTitle = (weekStart, t) => {
  const offset = weekStart.diff(dayjs().startOf("week"), "week");
  if (offset === 0) return t("insightsThisWeek");
  if (offset === -1) return t("insightsLastWeek");
  if (offset === 1) return t("insightsNextWeek");
  return null;
};

// A week at a glance — time in meetings, free time, focus blocks, who you
// meet most — and the week's free times to share. Everything is worked out
// here from the events, on the device.
const InsightsTab = () => {
  const { t, language } = useTranslation();
  const accent = useAccentClasses();
  const prefs = useTimelinePrefs();
  const workingHours = prefs.workingHours.enabled ? prefs.workingHours : { start: 9, end: 17 };
  const selected = useSelector((state) => state.calendar);
  // Refetch after a sync or an edit changes the loaded events.
  const revision = useSelector((state) => state.events.confirmedEventList);
  const [weekStart, setWeekStart] = useState(() =>
    dayjs(new Date(selected.year, selected.month, selected.date)).startOf("week"),
  );
  const [state, setState] = useState({ status: "loading", events: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, status: previous.events.length ? "refreshing" : "loading" }));
    // Last week too, for the comparison.
    fetchEventsInRange({
      timeMin: weekStart.subtract(1, "week").toISOString(),
      timeMax: weekStart.add(1, "week").toISOString(),
    })
      .then((items) => {
        if (!cancelled) setState({ status: "ready", events: dropCrossAccountDuplicates(items || []) });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "failed", events: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [weekStart, revision, attempt]);

  const week = useMemo(() => weekInsights(state.events, { weekStart, workingHours }), [state.events, weekStart, workingHours]);
  const lastWeek = useMemo(
    () => weekInsights(state.events, { weekStart: weekStart.subtract(1, "week"), workingHours }),
    [state.events, weekStart, workingHours],
  );

  const dayName = (date) => new Intl.DateTimeFormat(language, { weekday: "long" }).format(date.toDate());
  const range = `${new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(weekStart.toDate())} – ${new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(weekStart.add(6, "day").toDate())}`;
  const title = weekTitle(weekStart, t);
  const delta = week.meetingMinutes - lastWeek.meetingMinutes;
  const deltaText =
    delta === 0
      ? t("insightsSameAsLastWeek")
      : fill(t(delta > 0 ? "insightsMoreThanLastWeek" : "insightsLessThanLastWeek"), { duration: formatDurationShort(Math.abs(delta)) });
  const weekEnd = weekStart.add(6, "day").endOf("day");
  const canShare = weekEnd.isAfter(dayjs());

  const navButton = `flex h-8 w-8 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700 ${accent.focus}`;

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <div className="flex items-center justify-between px-1 pb-2">
        <button type="button" aria-label={t("insightsPrevWeekLabel")} onClick={() => setWeekStart((value) => value.subtract(1, "week"))} className={navButton}>
          <PrevChevron width={16} height={16} />
        </button>
        <div className="text-center" aria-live="polite">
          <p className="text-[14px] font-semibold text-gray-900 dark:text-slate-50">{title || range}</p>
          {title && <p className="text-[11.5px] text-gray-500 dark:text-slate-400">{range}</p>}
        </div>
        <button type="button" aria-label={t("insightsNextWeekLabel")} onClick={() => setWeekStart((value) => value.add(1, "week"))} className={navButton}>
          <NextChevron width={16} height={16} />
        </button>
      </div>

      <div className="flex-1 min-h-0 space-y-3 overflow-auto pb-4" tabIndex={-1}>
        {state.status === "failed" ? (
          <Card>
            <p className="text-[12.5px] text-gray-600 dark:text-slate-300">{t("insightsLoadFailed")}</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className={`text-[12.5px] font-semibold ${accent.text} ${accent.focus}`}>
              {t("insightsRetry")}
            </button>
          </Card>
        ) : state.status === "loading" ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Stat value={formatDurationShort(week.meetingMinutes)} label={t("insightsInMeetings")} hint={deltaText} />
              <Stat value={String(week.meetingCount)} label={t("insightsMeetings")} />
              <Stat value={formatDurationShort(week.freeMinutes)} label={t("insightsFreeTime")} />
              <Stat value={String(week.focusBlocks.count)} label={t("insightsFocusBlocks")} hint={t("insightsFocusHint")} />
            </div>

            <Card title={t("insightsDayChart")}>
              {week.meetingCount ? (
                <>
                  <DayChart days={week.days} busiest={week.busiest} language={language} />
                  <ul className="space-y-1 text-[12px] text-gray-600 dark:text-slate-300">
                    {week.busiest && <li>{fill(t("insightsBusiest"), { day: dayName(week.busiest.date), duration: formatDurationShort(week.busiest.minutes) })}</li>}
                    {week.backToBack > 0 && (
                      <li>{week.backToBack === 1 ? t("insightsBackToBackOne") : fill(t("insightsBackToBack"), { n: week.backToBack })}</li>
                    )}
                  </ul>
                </>
              ) : (
                <p className="text-[12.5px] text-gray-500 dark:text-slate-400">{t("insightsNoMeetings")}</p>
              )}
            </Card>

            {week.people.length > 0 && (
              <Card title={t("insightsPeople")}>
                <ul className="space-y-2">
                  {week.people.map((person) => (
                    <li key={person.email || person.name} className="flex items-center gap-2.5">
                      <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${accent.soft} ${accent.text}`}>
                        {(person.name || "?").charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-gray-900 dark:text-slate-50">{person.name}</span>
                        <span className="block text-[11.5px] text-gray-500 dark:text-slate-400">
                          {person.count === 1
                            ? fill(t("insightsPersonOne"), { duration: formatDurationShort(person.minutes) })
                            : fill(t("insightsPerson"), { n: person.count, duration: formatDurationShort(person.minutes) })}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {canShare && (
              <ShareFreeTimes
                events={state.events}
                from={dayjs().isAfter(weekStart) ? dayjs() : weekStart}
                to={weekEnd}
                workingHours={workingHours}
              />
            )}

            <p className="px-1 text-center text-[11px] text-gray-400 dark:text-slate-500">{t("insightsPrivacy")}</p>
          </>
        )}
      </div>
    </div>
  );
};

export default InsightsTab;
