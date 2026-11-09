import { useEffect, useMemo, useState } from "react";

import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraIcon from "../../assets/icons/VideoCameraIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import {
  formatDurationShort,
  formatEventDateTime,
  getRemainingMinutes,
} from "../../utils/timeFormat";
import { isDeclined } from "../CalendarEvents/CalendarTabSection/parts/timelineEventLook";
import { isGoogleMeetLink, isTeamsLink, isZoomLink } from "./searchUtils";
import { ACCENT_SOLID, accentClass } from "../common/accentStyles";
import SectionTitle from "./SectionTitle";

// The first upcoming event that has a clock time (all-day events have no
// "starts in"), hasn't ended, and you haven't declined — what "next" means
// on a calendar. Its index is its position in `upcomingEvents`, so Details
// can expand that same row in the list below.
const findNextUpEvent = (upcomingEvents, now) => {
  const index = upcomingEvents.findIndex(
    (event) =>
      event.start?.dateTime &&
      new Date(event.end?.dateTime) > now &&
      !isDeclined(event),
  );
  return index === -1 ? null : { event: upcomingEvents[index], index };
};

const getPlatformLabel = (event) => {
  if (isGoogleMeetLink(event.hangoutLink)) return "Google Meet";
  if (isTeamsLink(event.hangoutLink)) return "Microsoft Teams";
  if (isZoomLink(event.hangoutLink)) return "Zoom";
  return event.location || null;
};

// formatDurationShort tops out at hours ("50h 10m"); past a day, days and
// hours read better.
const formatCountdown = (minutes) => {
  if (minutes < 24 * 60) return formatDurationShort(minutes);
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  return hours ? `${days}d ${hours}h` : `${days}d`;
};

// Re-renders every 30s so the countdown ticks along (same cadence as
// useEventTiming on the event detail overlay).
const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
};

// The card's palette, modelled on the design mockup (dark, indigo — which
// `indigo` reproduces exactly) and carried over to every accent with the same
// structure: a deep accent-tinted card, a muted accent border, a light accent
// countdown, and the shared solid accent Join button (see accentStyles.js).
// Spelled out in full per accent so Tailwind's scanner emits every class — a
// template-built name like `bg-${accent}-50` never appears in source.
const ACCENT_PALETTES = {
  indigo: {
    card: "border-[#c7c9f5] bg-[#eef0fd] dark:border-[#3c3f81] dark:bg-[#1b213e]",
    countdown: "text-[#4b48d6] dark:text-[#b9b8fa]",
    details: "border-[#c7c9f5] text-[#2f3480] hover:bg-[#e3e5fb] dark:border-[#3d4363] dark:text-[#d8dbe7]",
  },
  blue: {
    card: "border-blue-200 bg-blue-50 dark:border-blue-500/40 dark:bg-blue-950/50",
    countdown: "text-blue-700 dark:text-blue-300",
    details: "border-blue-200 text-blue-800 hover:bg-blue-100 dark:border-blue-400/30 dark:text-blue-50",
  },
  rose: {
    card: "border-rose-200 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-950/50",
    countdown: "text-rose-700 dark:text-rose-300",
    details: "border-rose-200 text-rose-800 hover:bg-rose-100 dark:border-rose-400/30 dark:text-rose-50",
  },
  green: {
    card: "border-green-200 bg-green-50 dark:border-green-500/40 dark:bg-green-950/50",
    countdown: "text-green-700 dark:text-green-300",
    details: "border-green-200 text-green-800 hover:bg-green-100 dark:border-green-400/30 dark:text-green-50",
  },
  teal: {
    card: "border-teal-200 bg-teal-50 dark:border-teal-500/40 dark:bg-teal-950/50",
    countdown: "text-teal-700 dark:text-teal-300",
    details: "border-teal-200 text-teal-800 hover:bg-teal-100 dark:border-teal-400/30 dark:text-teal-50",
  },
  violet: {
    card: "border-violet-200 bg-violet-50 dark:border-violet-500/40 dark:bg-violet-950/50",
    countdown: "text-violet-700 dark:text-violet-300",
    details: "border-violet-200 text-violet-800 hover:bg-violet-100 dark:border-violet-400/30 dark:text-violet-50",
  },
  orange: {
    card: "border-orange-200 bg-orange-50 dark:border-orange-500/40 dark:bg-orange-950/50",
    countdown: "text-orange-700 dark:text-orange-300",
    details: "border-orange-200 text-orange-800 hover:bg-orange-100 dark:border-orange-400/30 dark:text-orange-50",
  },
};

// Text stays neutral, from the mockup, so only the tint, the call to action
// and the Details outline change with the accent.
const DAY_LABEL = "text-[#6b7186] dark:text-[#9ca3bb]";
const TITLE = "text-[#111527] dark:text-[#f2f3f8]";
const META = "text-[#565d75] dark:text-[#afb5ca]";
const DETAILS_BASE = "bg-white dark:bg-transparent dark:hover:bg-white/5";

// The browse page's headline card: the next event, a countdown to it, and
// one-click Join (when it has a meeting link) / Details.
const NextUpCard = ({
  upcomingEvents,
  accentColor,
  focusRingClass,
  handleToggleEventDetail,
  expandedCardRef,
  t,
}) => {
  const now = useNow();
  const palette = ACCENT_PALETTES[accentColor] || ACCENT_PALETTES.indigo;
  const timeFormat = useTimeFormat();
  const nextUp = useMemo(
    () => findNextUpEvent(upcomingEvents, now),
    [upcomingEvents, now],
  );

  if (!nextUp) return null;
  const { event, index } = nextUp;

  const startsAt = new Date(event.start.dateTime);
  const endsAt = new Date(event.end.dateTime);
  const isLive = startsAt <= now;

  const start = formatEventDateTime(event.start.dateTime, timeFormat);
  const end = formatEventDateTime(event.end.dateTime, timeFormat);
  // "6:00 – 6:50 PM": 12-hour times lose their leading zero, and the start
  // drops its AM/PM when both ends share it.
  const trimHour = (text, period) => (period ? text.replace(/^0(\d)/, "$1") : text);
  const startText = trimHour(
    start.period === end.period ? start.hourMinute : start.time,
    start.period,
  );
  const timeRange = `${startText} – ${trimHour(end.time, end.period)}`;
  const duration = formatDurationShort(getRemainingMinutes(endsAt, startsAt));

  const dayDiff = Math.round(
    (new Date(startsAt).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) /
      86400000,
  );
  const dayLabel =
    dayDiff <= 0
      ? t("today")
      : dayDiff === 1
        ? t("tomorrow")
        : new Intl.DateTimeFormat(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          }).format(startsAt);

  const meta = [timeRange, duration, getPlatformLabel(event)]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-1.5">
      <SectionTitle>{t("nextUp")}</SectionTitle>
      <div className={`mx-0.5 p-3 rounded-xl border ${palette.card}`}>
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
          {isLive ? (
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
              {t("liveNow")} · {t("endsIn")}{" "}
              {formatDurationShort(getRemainingMinutes(endsAt, now))}
            </span>
          ) : (
            <span
              className={`flex items-center gap-1.5 ${palette.countdown}`}
            >
              <TimeClockOutlinedIcon width={12} height={12} className="shrink-0" />
              {t("startsIn")} {formatCountdown(getRemainingMinutes(startsAt, now))}
            </span>
          )}
          <span className={`shrink-0 font-medium ${DAY_LABEL}`}>
            {dayLabel}
          </span>
        </div>

        <p className={`mt-1.5 text-[13px] font-semibold truncate ${TITLE}`}>
          {event.summary || t("noTitle")}
        </p>
        <p className={`mt-0.5 text-[11px] truncate ${META}`}>
          {meta}
        </p>

        <div className="mt-2.5 flex items-center gap-2">
          {event.hangoutLink && (
            <a
              href={event.hangoutLink}
              target="_blank"
              rel="noreferrer"
              className={`flex-1 h-8 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white transition-colors ${accentClass(ACCENT_SOLID, accentColor)} ${focusRingClass}`}
            >
              <VideoCameraIcon width={13} height={13} />
              {t("joinMeeting")}
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              handleToggleEventDetail(event, index);
              // The expanded row sits in the Upcoming list, usually below
              // the fold. It mounts after the row's ~150ms exit animation
              // (see SearchResultRow), so wait that out before scrolling.
              setTimeout(() => {
                expandedCardRef.current?.scrollIntoView({
                  block: "nearest",
                  behavior: "smooth",
                });
              }, 250);
            }}
            className={`${event.hangoutLink ? "" : "flex-1"} h-8 px-3 rounded-lg border text-xs font-semibold transition-colors ${DETAILS_BASE} ${palette.details} ${focusRingClass}`}
          >
            {t("details")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NextUpCard;
