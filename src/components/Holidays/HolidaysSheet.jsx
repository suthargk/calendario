import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";

import HolidayIcon from "../../assets/icons/HolidayIcon";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import { fill } from "../CreateEvent/repeatLabels";
import useAccentClasses from "../common/useAccentClasses";

// Every public holiday in the month being viewed, in one list: the way to
// see a whole month's holidays now that they show on their own day only
// (the All day row / the list's holiday strip). Opened by tapping any
// holiday; picking one jumps to its day.
export const OPEN_HOLIDAYS = "calendario:open-holidays";
export const openHolidays = () => window.dispatchEvent(new CustomEvent(OPEN_HOLIDAYS));

const startKey = (holiday) => holiday.start?.date || holiday.start?.dateTime?.slice(0, 10) || "";

// The month's holidays, in date order, once each.
export const useMonthHolidays = () => {
  const publicHolidays = useSelector((state) => state.events.publicHolidays);
  const { year, month } = useSelector((state) => state.calendar);
  const prefix = dayjs(new Date(year, month, 1)).format("YYYY-MM");
  const seen = new Set();
  return (publicHolidays || [])
    .filter((holiday) => startKey(holiday).startsWith(prefix))
    .filter((holiday) => {
      const key = `${startKey(holiday)}|${holiday.summary}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (startKey(a) < startKey(b) ? -1 : 1));
};

const HolidaysSheet = () => {
  const { t, language } = useTranslation();
  const accent = useAccentClasses();
  const dispatch = useDispatch();
  const { year, month } = useSelector((state) => state.calendar);
  const holidays = useMonthHolidays();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_HOLIDAYS, onOpen);
    return () => window.removeEventListener(OPEN_HOLIDAYS, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const appEl = typeof document !== "undefined" ? document.querySelector(".app") : null;
  if (!appEl) return null;

  const monthName = new Intl.DateTimeFormat(language, { month: "long" }).format(new Date(year, month, 1));
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short" });
  const today = dayjs().format("YYYY-MM-DD");

  const pick = (holiday) => {
    dispatch({ type: SET_CALENDAR_DATE, payload: dayjs(startKey(holiday)) });
    setOpen(false);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="holidays"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-0 z-50 flex items-end bg-black/30 dark:bg-black/50"
          onClick={() => setOpen(false)}
        >
          <motion.section
            role="dialog"
            aria-label={fill(t("holidaysInMonth"), { month: monthName })}
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 40 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[75%] w-full overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-slate-800"
          >
            <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3 dark:border-slate-700">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                <HolidayIcon width={16} height={16} aria-hidden="true" />
              </span>
              <h2 className="flex-1 text-[15px] font-semibold text-gray-900 dark:text-slate-50">
                {fill(t("holidaysInMonth"), { month: monthName })}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("close")}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700 ${accent.focus}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto p-2">
              {holidays.map((holiday) => {
                const key = startKey(holiday);
                const date = dayjs(key);
                const isToday = key === today;
                const isPast = key < today;
                return (
                  <li key={`${key}|${holiday.summary}`}>
                    <button
                      type="button"
                      onClick={() => pick(holiday)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-gray-50 dark:hover:bg-slate-700/60 ${accent.focus} ${isPast ? "opacity-55" : ""}`}
                    >
                      <span className={`flex w-10 shrink-0 flex-col items-center leading-none ${isToday ? accent.text : "text-gray-500 dark:text-slate-400"}`}>
                        <span className="text-[10.5px] font-semibold uppercase">{weekday.format(date.toDate())}</span>
                        <span className={`mt-1 text-[17px] font-semibold tabular-nums ${isToday ? "" : "text-gray-900 dark:text-slate-50"}`}>{date.date()}</span>
                      </span>
                      <span className="min-w-0 flex-1 text-[13.5px] font-medium text-gray-800 dark:text-slate-100">
                        {holiday.summary || t("noTitle")}
                      </span>
                      {isToday && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${accent.soft} ${accent.text}`}>{t("today")}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    appEl,
  );
};

export default HolidaysSheet;
