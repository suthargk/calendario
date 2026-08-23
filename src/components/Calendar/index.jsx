import { memo, useContext } from "react";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../App";
import { useTranslation } from "../../i18n";
import CalendarHeaderControls from "./parts/CalendarHeaderControls";
import useCalendarNavigation from "./parts/useCalendarNavigation";
import MonthGrid from "./MonthGrid";
import YearGrid from "./YearGrid";

const Calendar = ({
  currentFullDate,
  dispatch,
  onClose,
  reset,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { language, t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const shouldReduceMotion = useReducedMotion();

  const {
    mode,
    setMode,
    viewMonth,
    viewYear,
    setViewYear,
    isTodaySelected,
    handlePrevMonth,
    handleNextMonth,
    handleSelectMonth,
    handleSelectDay,
    handleToday,
    title,
  } = useCalendarNavigation({
    currentFullDate,
    dispatch,
    onClose,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
    language,
  });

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
      <CalendarHeaderControls
        title={title}
        mode={mode}
        setMode={setMode}
        isTodaySelected={isTodaySelected}
        handleToday={handleToday}
        handlePrevMonth={handlePrevMonth}
        handleNextMonth={handleNextMonth}
        setViewYear={setViewYear}
        accentColor={accentColor}
        t={t}
      />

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
