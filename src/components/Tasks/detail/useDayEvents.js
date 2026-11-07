import { useMemo, useSyncExternalStore } from "react";

import dayjs from "dayjs";
import { useSelector } from "react-redux";

import {
  getCachedMonthEvents,
  getMonthCacheRevision,
  subscribeMonthCache,
} from "../../../store/services/monthEvents";
import { getEventSortByTime, getSelectedDateEvents } from "../../../utils";

// The events on one day ("YYYY-MM-DD"), in time order — from the month on
// screen, or from the month cache for another month (empty until it's been
// fetched).
export default function useDayEvents(date) {
  const calendar = useSelector((state) => state.calendar);
  const confirmed = useSelector((state) => state.events.confirmedEventList);
  const cancelled = useSelector((state) => state.events.cancelledEventList);
  const revision = useSyncExternalStore(subscribeMonthCache, getMonthCacheRevision);

  return useMemo(() => {
    if (!date) return [];
    const day = dayjs(date);
    const isOnScreen = day.year() === calendar.year && day.month() === calendar.month;
    const month = isOnScreen
      ? { confirmed, cancelled }
      : getCachedMonthEvents(day.year(), day.month()) || { confirmed: [], cancelled: [] };
    return getEventSortByTime(
      getSelectedDateEvents(month.confirmed, month.cancelled, {
        year: day.year(),
        month: day.month(),
        date: day.date(),
      }),
      true,
    );
    // `revision` stands for the month cache's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, calendar.year, calendar.month, confirmed, cancelled, revision]);
}
