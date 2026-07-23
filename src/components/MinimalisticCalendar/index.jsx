import React, { memo, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import CalendarTop from "../Calendar/CalendarTop";
import { AccentColorContext } from "../../App";
import PrevChevron from "../../assets/icons/PrevChevron";
import NextChevron from "../../assets/icons/NextChevron";
import { outlineColor } from "../../color";
import MinimalisticCalendarBody from "./MinimalisticCalendarBody";
import ToolTip from "../common/ToolTip";
import { useTranslation } from "../../i18n";

const MinimalisticCalendarTop = ({
  format,
  handlePrevMonth,
  handleNextMonth,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const shouldReduceMotion = useReducedMotion();
  const [onPrevMonthMouseOver, setOnPrevMonthMouseOver] = useState(false);
  const [onNextMonthMouseOver, setOnNextMonthMouseOver] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setOnNextMonthMouseOver(false);
      setOnPrevMonthMouseOver(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, [onPrevMonthMouseOver, onNextMonthMouseOver]);

  return (
    <div
      style={{ padding: "5px" }}
      className="flex justify-between w-full rounded-full bg-gray-100 dark:bg-slate-800"
    >
      <button
        onClick={handlePrevMonth}
        className={`relative p-1.5 rounded-full shadow bg-white dark:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        onMouseEnter={() => setOnPrevMonthMouseOver(true)}
        onMouseLeave={() => setOnPrevMonthMouseOver(false)}
        onFocus={() => setOnPrevMonthMouseOver(true)}
        onBlur={() => setOnPrevMonthMouseOver(false)}
      >
        <PrevChevron width={11} height={11} />
        {onPrevMonthMouseOver && (
          <ToolTip direction="left" text={t("previousMonth")} />
        )}
      </button>
      <div
        style={{ fontSize: "15px" }}
        className="select-none relative flex items-center justify-center"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={format}
            initial={{ opacity: 0, scale: 0.8, filter: "blur(5px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.8, filter: "blur(5px)" }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 400, damping: 35 }
            }
            className="inline-block whitespace-nowrap"
          >
            {format}
          </motion.span>
        </AnimatePresence>
      </div>
      <button
        onClick={handleNextMonth}
        className={`relative p-1.5 rounded-full shadow bg-white dark:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        onMouseEnter={() => setOnNextMonthMouseOver(true)}
        onMouseLeave={() => setOnNextMonthMouseOver(false)}
        onFocus={() => setOnNextMonthMouseOver(true)}
        onBlur={() => setOnNextMonthMouseOver(false)}
      >
        <NextChevron width={11} height={11} />
        {onNextMonthMouseOver && (
          <ToolTip direction="right" text={t("nextMonth")} />
        )}
      </button>
    </div>
  );
};

const MinimalisticCalendar = ({
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  return (
    <div className="space-y-3">
      <CalendarTop
        component={MinimalisticCalendarTop}
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
      <MinimalisticCalendarBody
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
    </div>
  );
};

export default memo(MinimalisticCalendar);
