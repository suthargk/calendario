import dayjs from "dayjs";
import {
  NEXT_MONTH,
  PREV_MONTH,
  RESET_CURRENT_TIME,
  SEARCH_VALUE,
  SET_CALENDAR_DATE,
  USER_SELECTED_DATE,
} from "../actions";

let currentDateObj = dayjs();

const INITIAL_STATE = {
  firstDayOfMonth: Number(currentDateObj.startOf("month").format("d")),
  date: currentDateObj.date(),
  month: currentDateObj.month(),
  daysInMonth: currentDateObj.daysInMonth(),
  year: currentDateObj.year(),
  day: currentDateObj.day(),
  daysInPreviousMonth: currentDateObj.subtract(1, "month").daysInMonth(),
  searchValue: "",
};

const applyPrevMonth = (state, action) => {
  const { date, month, year } = action.payload;
  currentDateObj = currentDateObj.subtract(1, "month");
  const firstDayOfMonth = Number(currentDateObj.startOf("month").format("d"));

  const day =
    dayjs().format("YYYY-MM-DD") ===
    dayjs(new Date(year, month, date)).format("YYYY-MM-DD")
      ? dayjs().day()
      : firstDayOfMonth;

  return {
    ...state,
    firstDayOfMonth,
    daysInMonth: currentDateObj.daysInMonth(),
    daysInPreviousMonth: currentDateObj.subtract(1, "month").daysInMonth(),
    date,
    day,
    month,
    year,
    searchValue: "",
  };
};

const applyNextMonth = (state, action) => {
  const { date, month, year } = action.payload;
  currentDateObj = currentDateObj.add(1, "month");
  const firstDayOfMonth = Number(currentDateObj.startOf("month").format("d"));

  return {
    ...state,
    firstDayOfMonth,
    daysInMonth: currentDateObj.daysInMonth(),
    daysInPreviousMonth: currentDateObj.subtract(1, "month").daysInMonth(),
    date,
    day: firstDayOfMonth,
    month,
    year,
    searchValue: "",
  };
};

const calendarReducer = (state = INITIAL_STATE, action) => {
  switch (action.type) {
    case PREV_MONTH: {
      return applyPrevMonth(state, action);
    }

    case NEXT_MONTH: {
      return applyNextMonth(state, action);
    }

    case SEARCH_VALUE: {
      const value = action.payload;
      return { ...state, searchValue: value };
    }

    // Unlike USER_SELECTED_DATE (same-month day picks) or PREV/NEXT_MONTH
    // (single-month steps), this jumps to an arbitrary date — e.g. a search
    // result in another month — so the whole month context is recomputed.
    case SET_CALENDAR_DATE: {
      const selected = action.payload; // dayjs instance
      currentDateObj = selected;

      return {
        ...state,
        firstDayOfMonth: Number(selected.startOf("month").format("d")),
        date: selected.date(),
        month: selected.month(),
        year: selected.year(),
        day: selected.day(),
        daysInMonth: selected.daysInMonth(),
        daysInPreviousMonth: selected.subtract(1, "month").daysInMonth(),
        searchValue: "",
      };
    }

    case USER_SELECTED_DATE: {
      const userSelectedDate = action.payload;

      return {
        ...state,
        day: userSelectedDate.day(),
        date: userSelectedDate.date(),
        searchValue: "",
      };
    }

    case RESET_CURRENT_TIME: {
      currentDateObj = dayjs(); // RESET current time
      return INITIAL_STATE;
    }

    default:
      return state;
  }
};

export default calendarReducer;
