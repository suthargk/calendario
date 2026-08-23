import { useEffect, useState } from "react";

import dayjs from "dayjs";

// Only the single soonest not-yet-started event within the next day gets
// the "starts in" tag, so it doesn't clutter every future event. Gated by
// how soon the event starts rather than requiring the viewed day to equal
// today's real date — an event at e.g. 00:00 lives in tomorrow's day
// bucket, but is still imminent while it's 23:55 today, and the moment the
// calendar day actually turns over it's no longer "upcoming" at all.
const NEXT_UPCOMING_WINDOW_MINUTES = 24 * 60;

export default function useNextUpcomingEventId(selectedDateEventList) {
  const [now, setNow] = useState(() => dayjs());

  useEffect(() => {
    const interval = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(interval);
  }, []);

  if (!selectedDateEventList.length) return null;

  const upcomingEvent = selectedDateEventList
    .filter((event) => event.start?.dateTime)
    .map((event) => ({ event, startsAt: dayjs(event.start.dateTime) }))
    .filter(
      ({ startsAt }) =>
        startsAt.isValid() &&
        startsAt.isAfter(now) &&
        startsAt.diff(now, "minute") <= NEXT_UPCOMING_WINDOW_MINUTES,
    )
    .sort((a, b) => a.startsAt.valueOf() - b.startsAt.valueOf())[0];

  return upcomingEvent?.event.id || null;
}
