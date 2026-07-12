import React, { useEffect, useMemo, useState } from "react";
import NextChevron from "../../../assets/icons/NextChevron";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useTranslation } from "../../../i18n";
import {
  formatDurationShort,
  getEventTimeBounds,
  getRemainingMinutes,
  isEventFinished,
  isEventOngoing,
} from "../../../utils/timeFormat";

const EventDetailOverlayTimeDuration = ({
  start,
  end,
  startTimeFormat,
  endTimeFormat,
  meetingStatus,
}) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const { startsAt, endsAt } = useMemo(
    () => getEventTimeBounds(start, end),
    [start?.dateTime, end?.dateTime],
  );

  const isOngoing = isEventOngoing(startsAt, endsAt, now);
  const isFinished = isEventFinished(endsAt, now);

  const countdownLabel = useMemo(() => {
    // A cancelled event isn't "ending" or "starting" in any meaningful
    // sense — the status banner already communicates that state instead.
    if (meetingStatus === "cancelled") return "";
    if (isOngoing) {
      return `${t("endsIn")} ${formatDurationShort(getRemainingMinutes(endsAt, now))}`;
    }
    if (!isFinished && startsAt && startsAt > now) {
      return `${t("startsIn")} ${formatDurationShort(getRemainingMinutes(startsAt, now))}`;
    }
    return "";
  }, [meetingStatus, isOngoing, isFinished, startsAt, endsAt, now, t]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-medium uppercase tracking-wide flex items-center gap-1.5 text-gray-500 dark:text-slate-400">
          <TimeClockOutlinedIcon
            width={13}
            height={13}
            className="text-gray-400 dark:text-slate-400"
          />
          {t("duration")}
        </h2>

        {countdownLabel && (
          <span
            className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
              isOngoing
                ? "text-green-700 bg-green-50 dark:bg-green-500/10 dark:text-green-400"
                : "text-amber-700 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400"
            }`}
          >
            <TimeClockOutlinedIcon
              width={12}
              height={12}
              className="shrink-0"
            />
            {countdownLabel}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <h3 className="min-w-0 shrink-0">
          <div className="truncate">
            <span className="text-xl font-medium mr-1">
              {startTimeFormat.hourMinute ?? startTimeFormat.time.split(" ")[0]}
            </span>
            {startTimeFormat.period ? (
              <span className="text-xs text-gray-700 font-medium dark:text-slate-400">
                {startTimeFormat.period}
              </span>
            ) : null}
          </div>
          <div className="text-gray-700 text-xs font-medium dark:text-slate-400 truncate">
            {startTimeFormat.fullDate}
          </div>
        </h3>
        <NextChevron width={12} height={12} className="shrink-0" />
        <h3 className="min-w-0 shrink-0">
          <div className="truncate">
            <span className="text-xl font-medium mr-1">
              {endTimeFormat.hourMinute ?? endTimeFormat.time.split(" ")[0]}
            </span>
            {endTimeFormat.period ? (
              <span className="text-xs text-gray-700 font-medium dark:text-slate-400">
                {endTimeFormat.period}
              </span>
            ) : null}
          </div>
          <div className="text-gray-700 text-xs font-medium dark:text-slate-400 truncate">
            {endTimeFormat.fullDate}
          </div>
        </h3>
      </div>
    </div>
  );
};

export default EventDetailOverlayTimeDuration;
