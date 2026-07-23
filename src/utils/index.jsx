import dayjs from 'dayjs';

import CheckedIcon from '../assets/icons/CheckedIcon';
import CloseIcon from '../assets/icons/CloseIcon';
import QuestionMark from '../assets/icons/QuestionMark';
import {
  getDailyRruleEvents,
  getMonthDifference,
  getMonthlyRruleEvents,
  getWeeklyRruleEvents,
  getYearlyRruleEvents,
  weeksBetween,
} from '../store/reducers/utils';

export const getRowDates = (
  rowIndex,
  firstDayOfMonth,
  daysInMonth,
  daysInPreviousMonth
) => {
  let arr = new Array(7).fill(0);
  const dayColumns = 7;

  if (rowIndex === 0) {
    arr = arr.map((_, i) =>
      i < firstDayOfMonth
        ? {
            date: daysInPreviousMonth + 1 + i - firstDayOfMonth,
            isPrevMonthDate: true,
            isNextMonthDate: false,
            isCurrentMonthDate: false,
          }
        : {
            date: i + 1 - firstDayOfMonth,
            isPrevMonthDate: false,
            isNextMonthDate: false,
            isCurrentMonthDate: true,
          }
    );
  } else {
    const rowDayStartsWith =
      dayColumns - firstDayOfMonth + 1 + dayColumns * (rowIndex - 1);

    arr = arr.map((_, i) => {
      if (i + rowDayStartsWith > daysInMonth)
        return {
          date: i + rowDayStartsWith - daysInMonth,
          isNextMonthDate: true,
          isPrevMonthDate: false,
          isCurrentMonthDate: false,
        };
      return {
        date: i + rowDayStartsWith,
        isNextMonthDate: false,
        isPrevMonthDate: false,
        isCurrentMonthDate: true,
      };
    });
  }

  return arr;
};

export const getNextMonthDate = (nextMonth, year) => {
  return {
    nextMonth: nextMonth > 11 ? 0 : nextMonth,
    nextYear: nextMonth > 11 ? year + 1 : year,
  };
};

export const getPrevMonthDate = (prevMonth, year) => {
  return {
    prevMonth: prevMonth < 0 ? 11 : prevMonth,
    prevYear: prevMonth < 0 ? year - 1 : year,
  };
};

export const getRecurrenceStatusList = (event) => {
  return event.recurrence[0].split(";").reduce(
    (obj, item) => {
      const splitedItem = item.split("=");
      return { ...obj, [splitedItem[0]]: splitedItem[1] };
    },
    { INTERVAL: "1" }
  );
};

export const getNormalizeRecurrenceStatusListInString = (
  event,
  userSelectedDateFormat
) => {
  const recurrenceStatusList = {
    ...getRecurrenceStatusList(event),
    UNTIL: userSelectedDateFormat,
  };

  const recurrenceStatusListString = Object.keys(recurrenceStatusList).reduce(
    (string, recurrenceStatusKey) => {
      if (
        !(
          recurrenceStatusKey === "INTERVAL" &&
          recurrenceStatusList[recurrenceStatusKey] == "1"
        )
      ) {
        return (
          string +
          `${recurrenceStatusKey}=${recurrenceStatusList[recurrenceStatusKey]};`
        );
      }
      return string;
    },
    ""
  );

  return recurrenceStatusListString;
};

// All-day events carry date-only strings (`start.date`/`end.date`) instead
// of `dateTime`. Parse those with dayjs so they land on LOCAL midnight —
// `new Date("YYYY-MM-DD")` parses as UTC midnight, which shifts the event to
// the previous day in timezones west of UTC.
export const getEventStartAt = (event) =>
  event.start?.dateTime
    ? new Date(event.start.dateTime)
    : dayjs(event.start?.date).toDate();

export const getEventEndAt = (event) => {
  if (event.end?.dateTime) return new Date(event.end.dateTime);
  if (event.end?.date) {
    // An all-day `end.date` is EXCLUSIVE (the day after the event ends) —
    // pull it back a tick so a one-day event doesn't also match the next day.
    return dayjs(event.end.date).subtract(1, "millisecond").toDate();
  }
  return getEventStartAt(event);
};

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

export const getAttendeeStatus = (status) => {
  switch (status) {
    case "accepted": {
      return (
        <CheckedIcon
          width={7}
          height={7}
          className="bg-green-500 rounded-full text-white p-[1px] ring-1 ring-white	dark:ring-slate-600"
        />
      );
    }

    case "declined": {
      return (
        <CloseIcon
          width={7}
          height={7}
          className="bg-red-500 rounded-full text-white p-[1px] ring-1	ring-white	dark:ring-slate-600"
        />
      );
    }

    case "tentative": {
      return (
        <QuestionMark
          width={6}
          height={6}
          className="bg-orange-500 rounded-full text-white p-[1px] ring-1	ring-white	dark:ring-slate-600"
        />
      );
    }

    default:
      return null;
  }
};

export const getMeetingStatus = (status) => {
  switch (status) {
    case "confirmed":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-green-800 bg-green-100">
          Confirmed
        </span>
      );

    case "cancelled":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-red-800 bg-red-100">
          Cancelled
        </span>
      );

    case "tentative":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-orange-800 bg-orange-100">
          Cancelled
        </span>
      );

    default:
      return null;
  }
};

// The `= ""` default only covers a missing/undefined argument — an
// explicit `null` (e.g. an organizer with no display name and no email)
// skips it and reaches `.length` directly, so that's guarded separately.
export const truncateText = (text = "", maxLength = 30) => {
  const value = text ?? "";
  return value.length > maxLength ? value.slice(0, maxLength) + "..." : value;
};

export const getISOReplaceMilliSeconds = (date) => {
  return date.toISOString().replace(".000", "").replace(/[-:]/g, "");
};

export const getEventSortByTime = (eventList, isSortByAsc) => {
  return eventList.sort((a, b) => {
    // Compare actual chronological instants (dayjs resolves each event's own
    // UTC offset), not raw time-of-day strings — Google keeps a local offset
    // (+HH:MM) while Outlook events are normalized to UTC (Z), so string
    // comparison mixes incomparable bases once multiple calendars/providers
    // are combined.
    // Fall back to the date-only field so all-day events (no dateTime) sort
    // at local midnight, ahead of the day's timed events.
    const diff =
      dayjs(a.start.dateTime || a.start.date).valueOf() -
      dayjs(b.start.dateTime || b.start.date).valueOf();
    return isSortByAsc ? diff : -diff;
  });
};
