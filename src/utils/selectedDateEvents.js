import dayjs from 'dayjs';

import {
  getDailyRruleEvents,
  getMonthDifference,
  getMonthlyRruleEvents,
  getWeeklyRruleEvents,
  getYearlyRruleEvents,
  weeksBetween,
} from '../store/reducers/utils';
import { getEventEndAt, getEventStartAt } from './eventDateBounds';
import { getRecurrenceStatusList } from './recurrenceStatus';

export const getSelectedDateEvents = (
  confirmedEventList,
  cancelledEventList,
  userSelectedDate
) => {
  const { date, month, year } = userSelectedDate;

  const userSelected = dayjs(new Date(year, month, date));

  const userSelectedDateEvents = confirmedEventList.filter((event) => {
    const hasUserSelectedDateEventCancelled = cancelledEventList.find(
      (cancelledEvent) =>
        cancelledEvent.recurringEventId === event.id &&
        userSelected.format("YYYY-MM-DD") ===
          dayjs(
            cancelledEvent.originalStartTime.dateTime ||
              cancelledEvent.originalStartTime.date
          ).format("YYYY-MM-DD")
    );

    if (hasUserSelectedDateEventCancelled) return;

    const eventStartAt = getEventStartAt(event);
    if (event.recurrence) {
      const recurrenceStatusList = getRecurrenceStatusList(event);
      const dayDifference = dayjs(userSelected).diff(
        dayjs(eventStartAt).startOf("day"),
        "day"
      );

      switch (recurrenceStatusList["RRULE:FREQ"]) {
        case "DAILY": {
          return getDailyRruleEvents({
            recurrenceStatusList,
            event,
            userSelected,
            dateDifference: dayDifference,
          });
        }
        case "WEEKLY": {
          const resetEventStartAtTime = new Date(
            dayjs(eventStartAt).startOf("day")
          );
          const weekDifference = weeksBetween(
            resetEventStartAtTime,
            userSelected
          );

          return getWeeklyRruleEvents({
            recurrenceStatusList,
            event,
            eventStartAt: resetEventStartAtTime,
            userSelected,
            dayDifference,
            dateDifference: weekDifference,
          });
        }

        case "MONTHLY": {
          const monthDifference = getMonthDifference(
            eventStartAt,
            userSelected
          );

          return getMonthlyRruleEvents({
            recurrenceStatusList,
            event,
            userSelected,
            dateDifference: monthDifference,
          });
        }

        case "YEARLY": {
          const yearDifference =
            userSelected.getFullYear() - eventStartAt.getFullYear();

          return getYearlyRruleEvents({
            event,
            recurrenceStatusList,
            userSelected,
            dateDifference: yearDifference,
          });
        }
      }
    }

    const eventEndAt = getEventEndAt(event);
    const selectedDayStart = dayjs(userSelected).startOf("day").toDate();
    const selectedDayEnd = dayjs(userSelected).endOf("day").toDate();

    // Exclusive end: an event that ends exactly at midnight has already
    // ended by the time the next day starts, so it must not also match it.
    if (eventStartAt <= selectedDayEnd && eventEndAt > selectedDayStart)
      return event;
  });

  return userSelectedDateEvents;
};
