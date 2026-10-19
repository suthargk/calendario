import dayjs from "dayjs";

import { NEXT_MONTH, PREV_MONTH, USER_SELECTED_DATE } from "../../../store/actions";
import { getNextMonthDate, getPrevMonthDate } from "../../../utils";

// Selecting a day strip cell — same-month steps just dispatch the new
// selected date; a step that lands in the neighboring month also flips the
// displayed month/year, and the month cache loads it from there (see
// store/services/monthEvents.js).
export default function useDateNavigation({ currentMonth, currentYear, dispatch }) {
  const handleUserSelectDate = (dateObj) => {
    let selectedDateMonth = currentMonth;
    let selectedDateYear = currentYear;

    if (dateObj.isNextMonthDate) {
      const { nextMonth, nextYear } = getNextMonthDate(
        selectedDateMonth + 1,
        selectedDateYear
      );

      selectedDateMonth = nextMonth;
      selectedDateYear = nextYear;

      dispatch({
        type: NEXT_MONTH,
        payload: {
          date: dateObj.date,
          month: selectedDateMonth,
          year: selectedDateYear,
          day: dateObj.day,
        },
      });
    }

    if (dateObj.isPrevMonthDate) {
      const { prevMonth, prevYear } = getPrevMonthDate(
        selectedDateMonth - 1,
        selectedDateYear
      );

      selectedDateMonth = prevMonth;
      selectedDateYear = prevYear;

      dispatch({
        type: PREV_MONTH,
        payload: {
          date: dateObj.date,
          month: selectedDateMonth,
          year: selectedDateYear,
          day: dateObj.day,
        },
      });
    }

    const selectedDate = dayjs(
      new Date(selectedDateYear, selectedDateMonth, dateObj.date)
    );

    dispatch({
      type: USER_SELECTED_DATE,
      payload: selectedDate,
    });
  };

  return handleUserSelectDate;
}
