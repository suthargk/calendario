import React, { useContext, useEffect, useMemo, useState } from "react";
import { AccentColorContext } from "../../../App";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import CloseIcon from "../../../assets/icons/CloseIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";
import { bgColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import {
  formatDurationShort,
  getEventTimeBounds,
  getRemainingMinutes,
  isEventFinished,
  isEventOngoing,
} from "../../../utils/timeFormat";

// Only surface "starts in" for events that are actually imminent — without
// this window every future event on the calendar would show a "Starts in
// 1440 min" banner, which is just noise.
const UPCOMING_WINDOW_MINUTES = 24 * 60;

// border-opacity-* (not a color/50 suffix) since Tailwind can't statically
// detect a dynamically-suffixed opacity variant — see the same pattern used
// for the Location card's border.
const STATE_STYLES = {
  live: {
    wrapClassName:
      "bg-green-50 dark:bg-green-500/10 border border-opacity-40 dark:border-opacity-40 border-green-300 dark:border-green-400",
    textClassName: "text-green-700 dark:text-green-400",
    subTextClassName: "text-green-600/80 dark:text-green-400/70",
    dotClassName: "bg-green-500 animate-flash",
  },
  upcoming: {
    wrapClassName:
      "bg-amber-50 dark:bg-amber-500/10 border border-opacity-40 dark:border-opacity-40 border-amber-300 dark:border-amber-400",
    textClassName: "text-amber-700 dark:text-amber-400",
    subTextClassName: "text-amber-600/80 dark:text-amber-400/70",
  },
  ended: {
    wrapClassName:
      "bg-gray-100 dark:bg-slate-700/40 border border-opacity-40 dark:border-opacity-40 border-gray-300 dark:border-slate-500",
    textClassName: "text-gray-600 dark:text-slate-300",
    subTextClassName: "text-gray-500 dark:text-slate-400",
  },
  cancelled: {
    wrapClassName:
      "bg-red-50 dark:bg-red-500/10 border border-opacity-40 dark:border-opacity-40 border-red-300 dark:border-red-400",
    textClassName: "text-red-700 dark:text-red-400",
    subTextClassName: "text-red-600/80 dark:text-red-400/70",
  },
};

const STATE_ICON = {
  upcoming: TimeClockOutlinedIcon,
  ended: CheckedRoundedIcon,
  cancelled: CloseIcon,
};

const isSameCalendarDay = (a, b) =>
  a instanceof Date &&
  b instanceof Date &&
  a.toDateString() === b.toDateString();

// Persistent "Join Meeting" lives in the sticky footer regardless of
// timing — this banner is purely the event's current status (live /
// starting soon / ended / cancelled), with its own contextual Join action
// only where that action actually makes sense (live or about to start).
const EventStatusBanner = ({
  start,
  end,
  hangoutLink,
  meetingStatus,
  startTimeFormat,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const { startsAt, endsAt } = useMemo(
    () => getEventTimeBounds(start, end),
    [start?.dateTime, end?.dateTime],
  );

  const state = useMemo(() => {
    if (meetingStatus === "cancelled") return "cancelled";
    if (isEventOngoing(startsAt, endsAt, now)) return "live";
    if (isEventFinished(endsAt, now)) return "ended";
    if (startsAt && startsAt > now) {
      const minutesUntilStart = getRemainingMinutes(startsAt, now);
      if (minutesUntilStart <= UPCOMING_WINDOW_MINUTES) return "upcoming";
    }
    return null;
  }, [meetingStatus, startsAt, endsAt, now]);

  if (!state) return null;
  const style = STATE_STYLES[state];
  const Icon = STATE_ICON[state];

  let primaryText;
  let secondaryText;

  if (state === "live") {
    primaryText = t("liveNow");
    const elapsedMinutes = startsAt
      ? Math.max(0, Math.round((now.getTime() - startsAt.getTime()) / 60000))
      : 0;
    secondaryText = `${t("started")} ${formatDurationShort(elapsedMinutes)} ${t("ago")}`;
  } else if (state === "upcoming") {
    primaryText = `${t("startsIn")} ${formatDurationShort(getRemainingMinutes(startsAt, now))}`;
    const dayLabel = isSameCalendarDay(startsAt, now)
      ? t("today")
      : startTimeFormat?.fullDate;
    secondaryText = `${dayLabel} ${t("at")} ${startTimeFormat?.time || ""}`;
  } else if (state === "ended") {
    primaryText = t("ended");
    const minutesAgo = endsAt
      ? Math.max(0, Math.round((now.getTime() - endsAt.getTime()) / 60000))
      : 0;
    secondaryText = `${formatDurationShort(minutesAgo)} ${t("ago")}`;
  } else {
    primaryText = t("cancelled");
    secondaryText = `${startTimeFormat?.fullDate || ""} • ${startTimeFormat?.time || ""}`;
  }

  const showJoinButton =
    (state === "live" || state === "upcoming") && hangoutLink;

  return (
    <div
      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${style.wrapClassName}`}
    >
      <div className="flex-1 min-w-0 flex items-center gap-2">
        {state === "live" ? (
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${style.dotClassName}`}
          />
        ) : (
          <Icon
            width={14}
            height={14}
            className={`shrink-0 ${style.textClassName}`}
          />
        )}
        <div className="min-w-0">
          <p className={`text-xs font-medium truncate ${style.textClassName}`}>
            {primaryText}
          </p>
          <p className={`text-[10px] truncate ${style.subTextClassName}`}>
            {secondaryText}
          </p>
        </div>
      </div>

      {showJoinButton && (
        <a
          href={hangoutLink}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1.5 rounded-lg text-white duration-200 hover:opacity-90 ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`}
        >
          <VideoCameraOutlineIcon width={12} height={12} />
          {t("joinMeeting")}
        </a>
      )}
    </div>
  );
};

export default EventStatusBanner;
