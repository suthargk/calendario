import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import dayjs from 'dayjs';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { connect } from 'react-redux';

import { AccentColorContext } from '../../App';
import NextChevron from '../../assets/icons/NextChevron';
import PrevChevron from '../../assets/icons/PrevChevron';
import { bgColor, outlineColor } from '../../color';
import { useTranslation } from '../../i18n';
import {
  NEXT_MONTH,
  PREV_MONTH,
  USER_SELECTED_DATE,
} from '../../store/actions';
import {
  fetchEventsAPI,
  fetchHolidayAPI,
} from '../../store/services/utils';
import {
  getNextMonthDate,
  getPrevMonthDate,
} from '../../utils';
import ToolTip from '../common/ToolTip';
import { getPrevNextFiveDates } from './utils';

const CELL_WIDTH = 52;
const CELL_HEIGHT = 60;
// Cells rendered on each side of the selected date. Must exceed the widest
// layout's visible cells-per-side (3 in the side panel) by enough buffer
// that a slide — up to 3 cells per click, more when clicks accumulate
// mid-animation — never drags an empty edge into view.
const STRIP_RADIUS = 8;
// Cap on how many cells a single transition slides. Neighboring-day steps
// stay 1:1; long jumps (Today from weeks away, a full-calendar pick) get a
// "fake" capped glide in the right direction instead of scrolling the whole
// distance. Must stay below the strip's hidden buffer so edges never empty.
const MAX_SLIDE_CELLS = 3;

// Rendered twice per date — once in the sliding base row, once in the
// white-text copy clipped inside the selection pill — so both copies must
// derive identical scale/opacity from slideX or the pill mask misaligns.
// Cells shrink and dim with their live distance from the strip's center,
// giving the row its chained, receding look while it slides.
const DayCell = ({ dateObj, index, slideX, isPillCopy, language, onSelect }) => {
  const cellDistance = (x) =>
    Math.abs((index - STRIP_RADIUS) * CELL_WIDTH + x) / CELL_WIDTH;
  const scale = useTransform(slideX, (x) =>
    Math.max(0.8, 1 - 0.06 * cellDistance(x))
  );
  const opacity = useTransform(slideX, (x) =>
    Math.max(0.55, 1 - 0.1 * cellDistance(x))
  );

  return (
    <motion.div
      style={{
        minWidth: `${CELL_WIDTH}px`,
        height: `${CELL_HEIGHT}px`,
        scale,
        opacity,
      }}
      className={`py-2.5 flex flex-col justify-between items-center cursor-pointer text-center text-sm ${
        isPillCopy ? "text-white" : ""
      }`}
      onClick={onSelect}
    >
      <div
        className={`${
          isPillCopy ? "text-white" : "text-gray-400 dark:text-slate-400"
        } leading-none`}
      >
        {new Intl.DateTimeFormat(language, {
          weekday: "short",
        }).format(new Date(2023, 0, dateObj.day + 1))}
      </div>
      <div className="text-lg leading-none">
        {String(dateObj.date).padStart(2, "0")}
      </div>
    </motion.div>
  );
};

const MinimalisticCalendarBody = ({
  currentDate,
  currentDay,
  currentMonth,
  currentYear,
  dispatch,
  daysInPreviousMonth,
  daysInMonth,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { language, t } = useTranslation();
  const [onPrevDateMouseOver, setOnPrevDateMouseOver] = useState(false);
  const [onNextDateMouseOver, setOnNextDateMouseOver] = useState(false);
  const { accentColor } = useContext(AccentColorContext);

  const shouldReduceMotion = useReducedMotion();
  const slideX = useMotionValue(0);
  const prevSelectedRef = useRef(null);
  const fetchMonthRef = useRef(null);

  const prevNextFiveDates = getPrevNextFiveDates({
    currentDate,
    currentDay,
    daysInPreviousMonth,
    daysInMonth,
    radius: STRIP_RADIUS,
  });

  // Slide the re-centered strip from where the previous selection was
  // standing, so stepping between days reads as one continuous motion.
  // Any selection change animates: neighbor steps slide their true
  // distance, longer jumps are clamped to MAX_SLIDE_CELLS.
  // Must run before paint, otherwise the re-centered strip flashes for a
  // frame before the offset is applied.
  useLayoutEffect(() => {
    const prev = prevSelectedRef.current;
    prevSelectedRef.current = {
      date: currentDate,
      month: currentMonth,
      year: currentYear,
    };

    if (!prev || shouldReduceMotion) return;

    const dayDiff = dayjs(
      new Date(currentYear, currentMonth, currentDate)
    ).diff(dayjs(new Date(prev.year, prev.month, prev.date)), "day");

    if (!dayDiff) return;

    const stepDelta = Math.max(
      -MAX_SLIDE_CELLS,
      Math.min(MAX_SLIDE_CELLS, dayDiff)
    );

    // jump(), not set(): set() records the offset as one frame of movement,
    // and the spring inherits that huge synthetic velocity and overshoots
    // outward before returning.
    slideX.jump(slideX.get() + stepDelta * CELL_WIDTH);
    animate(slideX, 0, { type: "spring", stiffness: 400, damping: 35 });
  }, [currentDate, currentMonth, currentYear]);

  useEffect(() => {
    return () => clearTimeout(fetchMonthRef.current);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setOnPrevDateMouseOver(false);
      setOnNextDateMouseOver(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, [onPrevDateMouseOver, onNextDateMouseOver]);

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

  const renderDayCell = (dateObj, index, isPillCopy) => (
    <DayCell
      key={dateObj.date}
      dateObj={dateObj}
      index={index}
      slideX={slideX}
      isPillCopy={isPillCopy}
      language={language}
      onSelect={isPillCopy ? undefined : () => handleUserSelectDate(dateObj)}
    />
  );

  return (
    <div className="flex justify-between select-none relative">
      <div
        style={{ height: "inherit" }}
        className=" flex items-center bg-white dark:bg-slate-900 w-[32px]"
      >
        <button
          onClick={() => handleUserSelectDate(prevNextFiveDates[STRIP_RADIUS - 1])}
          className={`relative p-1.5 rounded-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
          onMouseEnter={() => setOnPrevDateMouseOver(true)}
          onMouseLeave={() => setOnPrevDateMouseOver(false)}
          onFocus={() => setOnPrevDateMouseOver(true)}
          onBlur={() => setOnPrevDateMouseOver(false)}
        >
          <PrevChevron width={11} height={11} />
          {onPrevDateMouseOver && (
            <ToolTip direction="left" text={t("previousDate")} />
          )}
        </button>
      </div>
      <div className="overflow-hidden relative">
        <motion.div
          style={{ x: slideX }}
          className="flex-1 flex justify-center"
        >
          {prevNextFiveDates.map((dateObj, index) =>
            renderDayCell(dateObj, index, false)
          )}
        </motion.div>

        {/* Selection pill pinned at the strip's center. The row above slides
            beneath it; this clipped white-text copy of the row slides in
            lockstep, so whatever passes over the pill renders white exactly
            within the pill's bounds. */}
        <div
          style={{
            width: `${CELL_WIDTH}px`,
            height: `${CELL_HEIGHT}px`,
            transform: "translateX(-50%)",
          }}
          className={`absolute top-0 left-1/2 rounded-lg overflow-hidden pointer-events-none ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode}`}
        >
          <motion.div
            style={{ x: slideX, marginLeft: `${-STRIP_RADIUS * CELL_WIDTH}px` }}
            className="flex text-white"
          >
            {prevNextFiveDates.map((dateObj, index) =>
              renderDayCell(dateObj, index, true)
            )}
          </motion.div>
        </div>

        {/* Edge fades: days entering or leaving the strip dissolve under
            these instead of getting hard-clipped at the container edge. */}
        <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent dark:from-slate-900 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent dark:from-slate-900 pointer-events-none" />
      </div>

      <div
        style={{ height: "inherit" }}
        className="flex items-center bg-white w-[32px] justify-end dark:bg-slate-900"
      >
        <button
          className={`relative p-1.5 rounded-full border border-gray-200 dark:bg-slate-700 dark:border-slate-600 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
          onClick={() => {
            handleUserSelectDate(prevNextFiveDates[STRIP_RADIUS + 1]);
          }}
          onMouseEnter={() => setOnNextDateMouseOver(true)}
          onMouseLeave={() => setOnNextDateMouseOver(false)}
          onFocus={() => setOnNextDateMouseOver(true)}
          onBlur={() => setOnNextDateMouseOver(false)}
        >
          <NextChevron width={11} height={11} />
          {onNextDateMouseOver && (
            <ToolTip direction="right" text={t("nextDate")} />
          )}
        </button>
      </div>
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentDate: state.calendar.date,
    currentYear: state.calendar.year,
    currentMonth: state.calendar.month,
    currentDay: state.calendar.day,
    daysInPreviousMonth: state.calendar.daysInPreviousMonth,
    daysInMonth: state.calendar.daysInMonth,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(MinimalisticCalendarBody);
