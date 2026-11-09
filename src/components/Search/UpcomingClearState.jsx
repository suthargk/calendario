import { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import CalendarCheckIcon from "../../assets/icons/CalendarCheckIcon";
import { openCreateEvent } from "../CreateEvent/createEventEvents";
import { ACCENT_SOLID, accentClass } from "../common/accentStyles";

// The browse page when nothing is coming up at all (see BrowseSection):
// says so, points out that past events can still be searched, and offers
// the two likely next steps — create an event, or look back a month (the
// same filter as the Past tab).
const UpcomingClearState = ({
  selectedCalendarKeys,
  filterableSources,
  setWhenFilter,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);
  const calendarCount = selectedCalendarKeys?.size ?? filterableSources.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="text-center px-6 pt-16"
    >
      <span className="mx-auto mb-3 w-11 h-11 flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-500 dark:border-[#262d3b] dark:bg-[#171c28] dark:text-[#a3abbd]">
        <CalendarCheckIcon width={18} height={18} />
      </span>
      <p className="text-[13px] font-semibold text-gray-900 dark:text-[#edeff4]">
        {t("upcomingClearTitle")}
      </p>
      <p
        className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-[#a3abbd]"
        style={{ textWrap: "balance" }}
      >
        {calendarCount === 1
          ? t("upcomingClearBodyOne")
          : t("upcomingClearBody").replace("{n}", calendarCount)}
      </p>
      <div className="mt-4 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={openCreateEvent}
          className={`h-8 px-3.5 rounded-lg text-xs font-semibold text-white transition-colors ${accentClass(ACCENT_SOLID, accentColor)} ${focusRingClass}`}
        >
          {t("newEvent")}
        </button>
        <button
          type="button"
          onClick={() => setWhenFilter("last-30-days")}
          className={`h-8 px-3.5 rounded-lg border text-xs font-semibold transition-colors border-gray-200 bg-white text-gray-800 hover:bg-gray-50 dark:border-[#262d3b] dark:bg-[#171c28] dark:text-[#edeff4] dark:hover:bg-[#1c2230] ${focusRingClass}`}
        >
          {t("showPast30Days")}
        </button>
      </div>
    </motion.div>
  );
};

export default UpcomingClearState;
