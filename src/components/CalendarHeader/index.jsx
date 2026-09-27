import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import SettingIcon from "../../assets/icons/SettingIcon";
import FullCalendarIcon from "../../assets/icons/FullCalendarIcon";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import { connect } from "react-redux";
import { RESET_CURRENT_TIME } from "../../store/actions";
import dayjs from "dayjs";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AccentColorContext } from "../../App";
import Calendar from "../Calendar";
import { createPortal } from "react-dom";
import { outlineColor } from "../../color";
import ToolTip from "../common/ToolTip";
import SyncButton from "./SyncButton";
import LogoIcon from "../../assets/logo/LogoIcon";
import { useTranslation } from "../../i18n";
import useTimeFormat from "../../hooks/useTimeFormat";
import {
  SHOW_CURRENT_TIME_CHANGE_EVENT,
  SHOW_CURRENT_TIME_STORAGE_KEY,
} from "../Setting/Appearance/ShowCurrentTime";

const CalendarHeader = ({
  currentFullDate,
  setReset,
  reset,
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
  handleSettingPage,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const { month: currentMonth, year: currentYear } = currentFullDate;
  const [isFullCalendar, setIsFullCalendar] = useState(false);
  const [onFullCalendarMoveOver, setOnFullCalendarMoveOver] = useState(false);
  const [onSettingMouseOver, setOnSettingMouseOver] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  // Stable so the memoized <Calendar> doesn't re-render on every clock tick —
  // a re-render mid-open makes its `layout` animation measure the card while
  // the popup is still scaling and fling it in from the wrong spot.
  const closeFullCalendar = useCallback(() => setIsFullCalendar(false), []);

  const getInitialShowTime = () => {
    const stored = localStorage.getItem(SHOW_CURRENT_TIME_STORAGE_KEY);
    if (stored === null) return true;
    return stored === "true";
  };

  const [showCurrentTime, setShowCurrentTime] = useState(getInitialShowTime);
  const timeFormat = useTimeFormat();
  const [now, setNow] = useState(() => dayjs());

  const timeLabel = useMemo(() => {
    return now.format(timeFormat === "24" ? "HH:mm" : "hh:mm A");
  }, [now, timeFormat]);

  useEffect(() => {
    const handler = (e) => setShowCurrentTime(Boolean(e.detail));
    window.addEventListener(SHOW_CURRENT_TIME_CHANGE_EVENT, handler);
    return () =>
      window.removeEventListener(SHOW_CURRENT_TIME_CHANGE_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!showCurrentTime) return;
    const id = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(id);
  }, [showCurrentTime]);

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

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1 text-gray-700 dark:text-slate-50">
        <LogoIcon className="-rotate-12" width={24} height={24} />

        <h4 className="font-medium">Calendario</h4>
      </div>
      <div className="flex gap-1 text-gray-700 dark:text-slate-50">
        <button
          onClick={handleToday}
          className={`text-[12px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] dark:border-slate-700 border border-gray-150 font-medium px-1.5 rounded-md flex justify-center items-center ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          {t("today")}
        </button>
        {showCurrentTime && (
          <span className="text-[11px] lining-nums font-normal whitespace-nowrap rounded-lg flex items-center border border-transparent text-gray-600 dark:text-slate-300 select-none">
            {timeLabel}
          </span>
        )}
        <SyncButton currentFullDate={currentFullDate} />
        <button
          className={`full-calendar-btn relative p-1 duration-300 hover:bg-gray-100 dark:hover:bg-slate-700 dark:hover:text-slate-50 rounded-md hover:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
            isFullCalendar
              ? "bg-gray-100 text-gray-600 dark:text-slate-50 dark:bg-slate-700"
              : ""
          }`}
          onClick={() => {
            setIsFullCalendar((prev) => !prev);
          }}
          onMouseEnter={() => setOnFullCalendarMoveOver(true)}
          onMouseLeave={() => setOnFullCalendarMoveOver(false)}
          onFocus={() => setOnFullCalendarMoveOver(true)}
          onBlur={() => setOnFullCalendarMoveOver(false)}
        >
          <FullCalendarIcon width={20} height={20} />
          {onFullCalendarMoveOver && <ToolTip text={t("fullCalendar")} />}

          {isFullCalendar &&
            createPortal(
              <div
                className="absolute top-0 bottom-0 right-0 left-0"
                onClick={(e) => {
                  e.stopPropagation();
                  closeFullCalendar();
                }}
              ></div>,
              document.querySelector(".app"),
            )}

          <AnimatePresence>
            {isFullCalendar && (
              <motion.div
                onMouseOver={() => setOnFullCalendarMoveOver(false)}
                className="absolute top-0 -right-[30px] z-40 text-black cursor-default"
                // Grow from the card's top edge, right under the button's centre
                // (30px right offset + half the 28px button; card has mt-11).
                style={{ transformOrigin: "calc(100% - 44px) 44px" }}
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.92, y: -4 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: -2 }
                }
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                <Calendar
                  setReset={setReset}
                  reset={reset}
                  onClose={closeFullCalendar}
                  setIsEventSectionLoading={setIsEventSectionLoading}
                  setIsHolidaySectionLoading={setIsHolidaySectionLoading}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </button>
        <button
          onMouseEnter={() => {
            setOnSettingMouseOver(true);
          }}
          onClick={handleSettingPage}
          onMouseLeave={() => setOnSettingMouseOver(false)}
          onFocus={() => setOnSettingMouseOver(true)}
          onBlur={() => setOnSettingMouseOver(false)}
          className={`relative p-1 duration-300 dark:hover:text-slate-50 dark:hover:bg-slate-700 hover:bg-gray-100 rounded-md hover:text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <SettingIcon width={20} height={20} />
          {onSettingMouseOver && (
            <ToolTip direction="right" text={t("settings")} />
          )}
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

export default connect(mapStateToProps, mapToDispatch)(CalendarHeader);
