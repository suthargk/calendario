import { useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';

import { motion, useReducedMotion } from 'framer-motion';
import { connect } from 'react-redux';

import { AccentColorContext } from '../../App';
import NextChevron from '../../assets/icons/NextChevron';
import PrevChevron from '../../assets/icons/PrevChevron';
import { bgColor } from '../../color';
import { useTranslation } from '../../i18n';
import DayCell from './parts/DayCell';
import DayStripNavButton from './parts/DayStripNavButton';
import useTimelineView from '../../hooks/useTimelineView';
import { STEP_DAY_EVENT } from '../CalendarEvents/CalendarTabSection/parts/useTimelineKeyboard';
import {
  getCachedMonthEvents,
  getMonthCacheRevision,
  subscribeMonthCache,
} from '../../store/services/monthEvents';
import { getEventSortByTime, getSelectedDateEvents } from '../../utils';
import {
  CELL_HEIGHT,
  CELL_HEIGHT_WITH_DOTS,
  CELL_WIDTH,
  HEIGHT_TRANSITION,
  MAX_DAY_DOTS,
  STRIP_RADIUS,
  VISIBLE_RADIUS,
} from './parts/stripConstants';
import useDateNavigation from './parts/useDateNavigation';
import useDaySlideAnimation from './parts/useDaySlideAnimation';
import { getPrevNextFiveDates } from './utils';

const MinimalisticCalendarBody = ({
  currentDate,
  currentDay,
  currentMonth,
  currentYear,
  dispatch,
  daysInPreviousMonth,
  daysInMonth,
  confirmedEventList,
  cancelledEventList,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { language, t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const isTimelineView = useTimelineView();
  const { accentColor } = useContext(AccentColorContext);

  const slideX = useDaySlideAnimation({ currentDate, currentMonth, currentYear });
  const handleUserSelectDate = useDateNavigation({
    currentMonth,
    currentYear,
    dispatch,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  });

  const prevNextFiveDates = getPrevNextFiveDates({
    currentDate,
    currentDay,
    daysInPreviousMonth,
    daysInMonth,
    radius: STRIP_RADIUS,
  });

  // Stepping the day from elsewhere (the timeline's ←/→ keys, its day
  // headers) goes through the strip, so crossing into another month loads it
  // just like clicking that date here would.
  const stepDay = useRef(null);
  stepDay.current = (days) => {
    const dateObj = prevNextFiveDates[STRIP_RADIUS + days];
    if (dateObj) handleUserSelectDate(dateObj);
  };
  useEffect(() => {
    const onStep = (event) => stepDay.current(event.detail);
    window.addEventListener(STEP_DAY_EVENT, onStep);
    return () => window.removeEventListener(STEP_DAY_EVENT, onStep);
  }, []);

  // Bumped whenever the month cache's data changes — a neighbouring month
  // being prefetched, say.
  const cacheRevision = useSyncExternalStore(subscribeMonthCache, getMonthCacheRevision);

  // Under each date in Timeline view: a dot for a single event, two for
  // several, none for an empty day. Coloured like the event (the first two by
  // start time). Days spilling into a neighbouring month take their events
  // from the month cache (neighbours are prefetched), so they stay bare only
  // until that month has been fetched.
  const dotsByIndex = useMemo(() => {
    if (!isTimelineView) return null;

    const neighbours = new Map();
    const eventsOfMonth = (offset) => {
      if (offset === 0) return { confirmed: confirmedEventList, cancelled: cancelledEventList };
      if (!neighbours.has(offset)) {
        const neighbour = new Date(currentYear, currentMonth + offset, 1);
        neighbours.set(
          offset,
          getCachedMonthEvents(neighbour.getFullYear(), neighbour.getMonth()) || {
            confirmed: [],
            cancelled: [],
          },
        );
      }
      return neighbours.get(offset);
    };

    return prevNextFiveDates.map((dateObj) => {
      const monthOffset = dateObj.isPrevMonthDate ? -1 : dateObj.isNextMonthDate ? 1 : 0;
      const day = new Date(currentYear, currentMonth + monthOffset, dateObj.date);
      const { confirmed, cancelled } = eventsOfMonth(monthOffset);
      const events = getEventSortByTime(
        getSelectedDateEvents(confirmed, cancelled, {
          year: day.getFullYear(),
          month: day.getMonth(),
          date: day.getDate(),
        }),
        true,
      );

      return events.slice(0, MAX_DAY_DOTS).map((event) => event.color);
    });
    // prevNextFiveDates is rebuilt every render from the values below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isTimelineView,
    confirmedEventList,
    cancelledEventList,
    cacheRevision,
    currentDate,
    currentDay,
    currentMonth,
    currentYear,
    daysInPreviousMonth,
    daysInMonth,
  ]);

  // The dot row only takes room while some day in view has a dot: while events
  // load (or in a week with none) the strip stays compact, and it grows —
  // animated — once dots arrive.
  const showDots = Boolean(
    dotsByIndex
      ?.slice(STRIP_RADIUS - VISIBLE_RADIUS, STRIP_RADIUS + VISIBLE_RADIUS + 1)
      .some((dots) => dots.length),
  );
  const cellHeight = showDots ? CELL_HEIGHT_WITH_DOTS : CELL_HEIGHT;

  const renderDayCell = (dateObj, index, isPillCopy) => (
    <DayCell
      key={dateObj.date}
      dateObj={dateObj}
      index={index}
      slideX={slideX}
      isPillCopy={isPillCopy}
      language={language}
      cellHeight={cellHeight}
      showDots={showDots}
      dots={dotsByIndex?.[index]}
      onSelect={isPillCopy ? undefined : () => handleUserSelectDate(dateObj)}
    />
  );

  return (
    <div className="flex justify-between select-none relative">
      <DayStripNavButton
        direction="left"
        Icon={PrevChevron}
        tooltipText={t("previousDate")}
        onClick={() => handleUserSelectDate(prevNextFiveDates[STRIP_RADIUS - 1])}
      />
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
        <motion.div
          initial={false}
          animate={{ height: cellHeight }}
          transition={shouldReduceMotion ? { duration: 0 } : HEIGHT_TRANSITION}
          style={{
            width: `${CELL_WIDTH}px`,
            x: "-50%",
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
        </motion.div>

        {/* Edge fades: days entering or leaving the strip dissolve under
            these instead of getting hard-clipped at the container edge. */}
        <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent dark:from-slate-900 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent dark:from-slate-900 pointer-events-none" />
      </div>

      <DayStripNavButton
        direction="right"
        Icon={NextChevron}
        tooltipText={t("nextDate")}
        justify="justify-end"
        onClick={() => handleUserSelectDate(prevNextFiveDates[STRIP_RADIUS + 1])}
      />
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
    confirmedEventList: state.events.confirmedEventList,
    cancelledEventList: state.events.cancelledEventList,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(MinimalisticCalendarBody);
