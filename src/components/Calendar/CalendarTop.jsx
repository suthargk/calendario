import { useContext, useRef } from "react";

import dayjs from "dayjs";
import { connect } from "react-redux";

import { AccentColorContext } from "../../App";
import NextChevron from "../../assets/icons/NextChevron";
import PrevChevron from "../../assets/icons/PrevChevron";
import { textColor } from "../../color";
import { useTranslation } from "../../i18n";
import {
  NEXT_MONTH,
  PREV_MONTH,
  RESET_CURRENT_TIME,
} from "../../store/actions";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import { getNextMonthDate, getPrevMonthDate } from "../../utils";

const CalendarTop = ({
  currentFullDate,
  dispatch,
  setReset,
  component,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { language, t } = useTranslation();
  const { month: currentMonth, year: currentYear } = currentFullDate;
  const format = new Intl.DateTimeFormat(language, {
    month: "long",
    year: "numeric",
  }).format(new Date(currentYear, currentMonth));
  const { accentColor } = useContext(AccentColorContext);

  const fetchNextMonthRef = useRef(null);
  const fetchPrevMonthRef = useRef(null);

  const handlePrevMonth = () => {
    setIsEventSectionLoading(true);

    if (fetchPrevMonthRef.current) {
      clearTimeout(fetchPrevMonthRef.current);
    }
    const { prevMonth, prevYear } = getPrevMonthDate(
      currentMonth - 1,
      currentYear
    );

    const conditionalDate =
      prevMonth === dayjs().month() && prevYear === dayjs().year()
        ? dayjs().date()
        : 1;

    dispatch({
      type: PREV_MONTH,
      payload: {
        month: prevMonth,
        year: prevYear,
        date: conditionalDate,
      },
    });

    fetchPrevMonthRef.current = setTimeout(() => {
      fetchEventsAPI(prevYear, prevMonth, setIsEventSectionLoading);
      fetchHolidayAPI(prevYear, prevMonth, setIsHolidaySectionLoading);
    }, 200);
  };

  const handleNextMonth = () => {
    setIsEventSectionLoading(true);

    if (fetchNextMonthRef.current) {
      clearTimeout(fetchNextMonthRef.current);
    }

    const { nextMonth, nextYear } = getNextMonthDate(
      currentMonth + 1,
      currentYear
    );

    const conditionalDate =
      nextMonth === dayjs().month() && nextYear === dayjs().year()
        ? dayjs().date()
        : 1;

    dispatch({
      type: NEXT_MONTH,
      payload: {
        month: nextMonth,
        year: nextYear,
        date: conditionalDate,
      },
    });

    fetchNextMonthRef.current = setTimeout(() => {
      fetchEventsAPI(nextYear, nextMonth, setIsEventSectionLoading);
      fetchHolidayAPI(nextYear, nextMonth, setIsHolidaySectionLoading);
    }, 200);
  };

  const handleToday = () => {
    setReset(Math.random());
    dispatch({ type: RESET_CURRENT_TIME });

    const todaysMonth = dayjs().month();
    const todaysYear = dayjs().year();
    if (!(currentMonth === todaysMonth && currentYear === todaysYear)) {
      fetchEventsAPI(todaysYear, todaysMonth, setIsEventSectionLoading);
      fetchHolidayAPI(todaysYear, todaysMonth, setIsHolidaySectionLoading);
    }
  };

  const todayFullDate = dayjs().format("YYYY-MM-DD");
  const currentFullDateFormat = dayjs(
    new Date(currentYear, currentMonth, currentFullDate.date)
  ).format("YYYY-MM-DD");

  const Component = component;

  if (component)
    return (
      <Component
        format={format}
        handleNextMonth={handleNextMonth}
        handlePrevMonth={handlePrevMonth}
      />
    );

  return (
    <div className="flex justify-between items-center p-2">
      <div className="text-lg font-semibold dark:text-slate-50">{format}</div>
      <div className="flex justify-between items-center">
        <button
          className={`py-1.5 px-3 text-base rounded-md ${
            todayFullDate === currentFullDateFormat
              ? `${textColor[accentColor].dark} bg-gray-100 dark:bg-slate-700`
              : ""
          }`}
          onClick={handleToday}
        >
          {t("today")}
        </button>
        <button className="p-2" onClick={handlePrevMonth}>
          <PrevChevron className={`${textColor[accentColor].dark}`} />
        </button>
        <button className="p-2" onClick={handleNextMonth}>
          <NextChevron className={`${textColor[accentColor].dark}`} />
        </button>
      </div>
    </div>
  );
};

const mapToDispatch = (dispatch) => {
  return { dispatch };
};

const mapStateToProps = (state) => {
  return {
    currentFullDate: state.calendar,
  };
};

export default connect(mapStateToProps, mapToDispatch)(CalendarTop);
