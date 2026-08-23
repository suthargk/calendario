import { useEffect, useRef } from "react";

import dayjs from "dayjs";

import { NEXT_MONTH, PREV_MONTH, USER_SELECTED_DATE } from "../../../store/actions";
import { fetchEventsAPI, fetchHolidayAPI } from "../../../store/services/utils";
import { getNextMonthDate, getPrevMonthDate } from "../../../utils";

// Selecting a day strip cell — same-month steps just dispatch the new
// selected date; a step that lands in the neighboring month also flips the
// displayed month/year and (debounced) fetches its events/holidays.
export default function useDateNavigation({
  currentMonth,
  currentYear,
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) {
  const fetchMonthRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(fetchMonthRef.current);
  }, []);

  const handleUserSelectDate = (dateObj) => {
    let selectedDateMonth = currentMonth;
    let selectedDateYear = currentYear;

    if (dateObj.isNextMonthDate) {
      // Loading must flip on before the debounced fetch below, or the not
      // yet fetched month renders its empty state during the debounce.
      setIsEventSectionLoading(true);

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

      clearTimeout(fetchMonthRef.current);
      fetchMonthRef.current = setTimeout(() => {
        fetchEventsAPI(nextYear, nextMonth, setIsEventSectionLoading);
        fetchHolidayAPI(nextYear, nextMonth, setIsHolidaySectionLoading);
      }, 200);
    }

    if (dateObj.isPrevMonthDate) {
      setIsEventSectionLoading(true);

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

      clearTimeout(fetchMonthRef.current);
      fetchMonthRef.current = setTimeout(() => {
        fetchEventsAPI(prevYear, prevMonth, setIsEventSectionLoading);
        fetchHolidayAPI(prevYear, prevMonth, setIsHolidaySectionLoading);
      }, 200);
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
