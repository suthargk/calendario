import { useEffect, useMemo, useState } from "react";

import { useTranslation } from "../../../../../i18n";
import useTimeFormat from "../../../../../hooks/useTimeFormat";
import {
  formatDurationShort,
  formatEventDateTime,
  getEventProgressPercent,
  getEventTimeBounds,
  getRemainingMinutes,
  isEventFinished,
  isEventOngoing,
} from "../../../../../utils/timeFormat";

// Everything about where an event sits on the clock right now: formatted
// start/end times, live ongoing/finished state (re-evaluated every 30s so
// the card updates without a refetch), and the derived "starts in"/"ends
// in" labels.
export default function useEventCardTiming({ start, end, isOpen, isNextUpcoming }) {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();

  const startTimeFormat = useMemo(
    () => formatEventDateTime(start.dateTime, timeFormat),
    [start.dateTime, timeFormat],
  );

  const endTimeFormat = useMemo(
    () => formatEventDateTime(end.dateTime, timeFormat),
    [end.dateTime, timeFormat],
  );

  // Overnight/multi-day events need the end date spelled out somewhere, or
  // e.g. "10:00 PM - 1:00 AM" reads as ending before it starts.
  const isCrossDay =
    Boolean(start.dateTime && end.dateTime) &&
    startTimeFormat.shortDate !== endTimeFormat.shortDate;

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  const { startsAt, endsAt } = useMemo(
    () => getEventTimeBounds(start, end),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [start.dateTime, end?.dateTime],
  );

  const isOngoing = isEventOngoing(startsAt, endsAt, now);

  // Fade past events out once they're over, but not while the card is
  // expanded — the user is actively looking at its details at that point.
  const isFinished = isEventFinished(endsAt, now) && !isOpen;

  const progressPercent = useMemo(
    () => getEventProgressPercent(startsAt, endsAt, now),
    [startsAt, endsAt, now],
  );

  const remainingLabel = useMemo(() => {
    if (!isOngoing) return "";
    const remainingMinutes = getRemainingMinutes(endsAt, now);
    return `${t("endsIn")} ${formatDurationShort(remainingMinutes)}`;
  }, [isOngoing, endsAt, now, t]);

  const startsInLabel = useMemo(() => {
    if (!isNextUpcoming || isOngoing || !startsAt) return "";
    const minutesUntilStart = getRemainingMinutes(startsAt, now);
    return `${t("startsIn")} ${formatDurationShort(minutesUntilStart)}`;
  }, [isNextUpcoming, isOngoing, startsAt, now, t]);

  return {
    startTimeFormat,
    endTimeFormat,
    isCrossDay,
    isOngoing,
    isFinished,
    progressPercent,
    remainingLabel,
    startsInLabel,
  };
}
