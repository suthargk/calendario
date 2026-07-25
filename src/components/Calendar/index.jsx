import { memo, useContext, useState } from "react";

import dayjs from "dayjs";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../App";
import NextChevron from "../../assets/icons/NextChevron";
import PrevChevron from "../../assets/icons/PrevChevron";
import { outlineColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import { getNextMonthDate, getPrevMonthDate } from "../../utils";
import MonthGrid from "./MonthGrid";
import YearGrid from "./YearGrid";

// Browsing months/years here is purely local state — nothing is dispatched
// to Redux and no events/holidays are fetched until a specific day is
// clicked in MonthGrid. That keeps stepping through many months (or years,
// in the year view) free of the fetch-per-step behavior the old popover had.
// Because this component only exists while the popover is mounted (its
// parent renders it conditionally), every open starts fresh from whatever
// is actually selected — any unsaved browsing is naturally discarded on close.
const Calendar = ({
  currentFullDate,
  dispatch,
  onClose,
  setReset,
  reset,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { language, t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const shouldReduceMotion = useReducedMotion();

  const [mode, setMode] = useState("month"); // "month" | "year"
  const [viewMonth, setViewMonth] = useState(currentFullDate.month);
  const [viewYear, setViewYear] = useState(currentFullDate.year);

  const today = dayjs();
  // The Today button reflects whether the actual selected date is today —
  // not just whether the browsed view happens to be sitting on today's
  // month, which would light it up even while a different day is selected.
  const isTodaySelected =
    currentFullDate.date === today.date() &&
    currentFullDate.month === today.month() &&
    currentFullDate.year === today.year();

  const handlePrevMonth = () => {
    const { prevMonth, prevYear } = getPrevMonthDate(viewMonth - 1, viewYear);
    setViewMonth(prevMonth);
    setViewYear(prevYear);
  };

  const handleNextMonth = () => {
    const { nextMonth, nextYear } = getNextMonthDate(viewMonth + 1, viewYear);
    setViewMonth(nextMonth);
    setViewYear(nextYear);
  };

  const handleSelectMonth = (monthIndex) => {
    setViewMonth(monthIndex);
    setMode("month");
  };

  const handleSelectDay = ({ date, month, year }) => {
    const target = dayjs(new Date(year, month, date));
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

    // The store only holds the currently displayed month, same as the
    // "go to date" flow in Search — jumping to another month needs a
    // dedicated refetch.
    if (month !== currentFullDate.month || year !== currentFullDate.year) {
      fetchEventsAPI(year, month, setIsEventSectionLoading);
      fetchHolidayAPI(year, month, setIsHolidaySectionLoading);
    }

    onClose();
  };

  // "Today" is a decisive jump, not a browse step — it should actually
  // select today (like clicking today's cell would) rather than just
  // scrolling the view there and leaving the real selection untouched.
  const handleToday = () => {
    handleSelectDay({
      date: today.date(),
      month: today.month(),
      year: today.year(),
    });
  };

  const title =
    mode === "month"
      ? new Intl.DateTimeFormat(language, {
          month: "long",
          year: "numeric",
        }).format(new Date(viewYear, viewMonth))
      : String(viewYear);

  return (
    <motion.div
      layout
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 300, damping: 30 }
      }
      onClick={(e) => {
        e.stopPropagation();
      }}
      key={reset}
      style={{ borderWidth: "1px" }}
      className="bg-white p-2.5 shadow-2xl rounded-xl border-gray-200 select-none w-[272px] mt-11 ml-3.5 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-50"
    >
      <div className="flex justify-between items-center px-1 py-0.5">
        <button
          onClick={() => setMode((m) => (m === "month" ? "year" : "month"))}
          aria-label={mode === "month" ? t("selectYear") : t("backToMonth")}
          className={`text-sm font-semibold dark:text-slate-50 rounded-md px-1 -ml-1 py-0.5 cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          {title}
        </button>
        <div className="flex gap-2 justify-between items-center">
          <button
            className={`py-1 px-2 text-xs rounded-md ${
              isTodaySelected
                ? `${textColor[accentColor].dark} bg-gray-100 dark:bg-slate-700`
                : ""
            }`}
            onClick={handleToday}
          >
            {t("today")}
          </button>
          <button
            className="p-1"
            onClick={
              mode === "month"
                ? handlePrevMonth
                : () => setViewYear((y) => y - 1)
            }
            aria-label={
              mode === "month" ? t("previousMonth") : t("previousYear")
            }
          >
            <PrevChevron
              width={9}
              height={11}
              className={textColor[accentColor].dark}
            />
          </button>
          <button
            className="p-1"
            onClick={
              mode === "month"
                ? handleNextMonth
                : () => setViewYear((y) => y + 1)
            }
            aria-label={mode === "month" ? t("nextMonth") : t("nextYear")}
          >
            <NextChevron
              width={9}
              height={11}
              className={textColor[accentColor].dark}
            />
          </button>
        </div>
      </div>

      <motion.div
        layout
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 300, damping: 30 }
        }
        className="overflow-hidden"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={mode}
            initial={
              shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.98 }
            }
            animate={{ opacity: 1, scale: 1 }}
            exit={
              shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.98 }
            }
            transition={{ type: "spring", stiffness: 500, damping: 40 }}
            className="flex justify-center"
          >
            {mode === "month" ? (
              <MonthGrid
                viewYear={viewYear}
                viewMonth={viewMonth}
                selectedDate={currentFullDate}
                onSelectDay={handleSelectDay}
              />
            ) : (
              <YearGrid
                viewYear={viewYear}
                selectedDate={currentFullDate}
                onSelectMonth={handleSelectMonth}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentFullDate: state.calendar,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default memo(connect(mapStateToProps, mapDispatchToProps)(Calendar));
