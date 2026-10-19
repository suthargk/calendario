import { useEffect, useMemo, useState } from "react";

import {
  formatDurationShort,
  getEventTimeBounds,
  getRemainingMinutes,
  isEventFinished,
  isEventOngoing,
} from "../../../utils/timeFormat";

// Only count down to events that are actually imminent — without this window
// every future event would read "Starts in 1440h", which is just noise.
const UPCOMING_WINDOW_MINUTES = 24 * 60;

// Where the event sits on the clock right now — live, starting soon, over, or
// cancelled — with the label for it. Re-evaluated every 30s so it ticks
// along without a refetch.
export default function useEventTiming({ start, end, meetingStatus, t }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const { startsAt, endsAt } = useMemo(
    () => getEventTimeBounds(start, end),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [start?.dateTime, end?.dateTime],
  );

  if (meetingStatus === "cancelled") {
    return { state: "cancelled", label: t("cancelled") };
  }
  if (isEventOngoing(startsAt, endsAt, now)) {
    return {
      state: "live",
      label: t("liveNow"),
      detail: `${t("endsIn")} ${formatDurationShort(getRemainingMinutes(endsAt, now))}`,
    };
  }
  if (isEventFinished(endsAt, now)) {
    return { state: "ended", label: t("ended") };
  }
  if (startsAt && startsAt > now) {
    const minutesUntilStart = getRemainingMinutes(startsAt, now);
    if (minutesUntilStart <= UPCOMING_WINDOW_MINUTES) {
      return {
        state: "upcoming",
        label: `${t("startsIn")} ${formatDurationShort(minutesUntilStart)}`,
      };
    }
  }
  return { state: null };
}
