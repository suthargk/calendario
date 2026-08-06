import React, { useContext, useMemo } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import GoogleMeetIcon from "../../assets/icons/GoogleMeetIcon";
import NextChevron from "../../assets/icons/NextChevron";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import {
  bgColor,
  borderColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../color";
import { useTranslation } from "../../i18n";
import {
  formatEventDateTime,
  getCalendarDaySpan,
} from "../../utils/timeFormat";
import { getEventEnd, getEventStart } from "./searchUtils";

const HighlightedText = ({ text, query }) => {
  if (!query) return text;

  const matchIndex = text.toLowerCase().indexOf(query.toLowerCase());
  if (matchIndex === -1) return text;

  return (
    <>
      {text.slice(0, matchIndex)}
      <mark className="bg-amber-200 dark:bg-amber-500/40 dark:text-inherit rounded-sm">
        {text.slice(matchIndex, matchIndex + query.length)}
      </mark>
      {text.slice(matchIndex + query.length)}
    </>
  );
};

// `seriesCount` switches the row into its collapsed-series form: it stands
// for all matched occurrences of one recurring event, shows their count, and
// selecting it drills into the per-month occurrence list instead of
// navigating the calendar. Non-recurring events never carry a count badge.
const SearchEventRow = ({
  event,
  query = "",
  isActive,
  isPast,
  onSelect,
  rowRef,
  seriesCount,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const { accentColor } = useContext(AccentColorContext);

  const startDateTime = getEventStart(event);
  const endDateTime = getEventEnd(event);
  // originalStartTime covers cancelled occurrences, which carry no `start`
  // at all (same fallback as getEventStart) — without it a cancelled timed
  // event would render as "All day".
  const isAllDay = !(event.start?.dateTime || event.originalStartTime?.dateTime);

  const { fullDate, shortDate, time } = useMemo(
    () => formatEventDateTime(startDateTime, timeFormat),
    [startDateTime, timeFormat],
  );

  const endFormat = useMemo(
    () => formatEventDateTime(endDateTime, timeFormat),
    [endDateTime, timeFormat],
  );

  // All-day multi-day events store an exclusive `end.date` (a day past the
  // last shown day), so span math only applies to timed events here — same
  // scope as the cross-day badge on the main calendar card.
  const isMultiDay =
    !isAllDay && Boolean(endDateTime) && shortDate !== endFormat.shortDate;

  const dateLabel = isMultiDay
    ? new Date(startDateTime).getFullYear() ===
      new Date(endDateTime).getFullYear()
      ? `${shortDate} – ${endFormat.fullDate}`
      : `${fullDate} – ${endFormat.fullDate}`
    : fullDate;

  const dayCount = isMultiDay
    ? getCalendarDaySpan(startDateTime, endDateTime)
    : null;

  const timeLabel = isAllDay ? t("allDay") : time;
  const colorDotClass = bgColor[event.color]?.dark || "bg-blue-500";
  const dayCountBadgeClasses = event.color
    ? `${subtleBgColor[event.color].light} ${subtleBgColor[event.color].darkMode.dark} ${borderColor[event.color].dark} ${borderColor[event.color].darkMode.dark} ${textColor[event.color].dark}`
    : "bg-gray-100 dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-600 dark:text-slate-300";
  const providerIcon =
    event.provider === "outlook" ? (
      <OutlookIcon width={14} height={14} className="shrink-0" />
    ) : event.provider === "zoom" ? (
      <ZoomIcon width={14} height={14} className="shrink-0" />
    ) : (
      <GoogleMeetIcon width={14} height={14} className="shrink-0" />
    );

  return (
    <button
      ref={rowRef}
      onClick={() => onSelect(event)}
      // Marks this button as a navigableItems row so the page-level
      // handleKeyDown recognizes arrow-key presses fired while a row itself
      // holds focus (reached via Tab or a click), not just while the search
      // input does — see index.jsx's handleKeyDown.
      data-nav-row="true"
      className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-opacity duration-300 ${
        isActive
          ? // The accent border below (on the shared motion.span) already
            // marks this row as current — skipping the focus ring here
            // avoids two near-identical accent rings stacking when this
            // same row is also the browser-focused one (e.g. after a
            // click), which is especially visible in dark mode where both
            // colors are similarly vivid.
            ""
          : `hover:bg-gray-50 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`
      } ${isPast ? "opacity-50" : ""}`}
    >
      {/* Shared layoutId: framer-motion animates this highlight — border and
          background both — sliding from its previous active row to this one
          (arrow-key navigation) instead of just popping in/out per row, same
          "magic move" pattern as Tab.jsx's tab underline. Both live on this
          one moving element (rather than a static border on the button
          above) precisely so the border slides along with it too. */}
      {isActive && (
        <motion.span
          layoutId="search-active-row-bg"
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 40,
            mass: 0.6,
          }}
          className={`absolute inset-0 rounded-lg border ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`}
        />
      )}
      <span
        className={`z-10 shrink-0 w-2 h-2 rounded-full ${colorDotClass}`}
      ></span>
      <div className="z-10 flex-1 min-w-0">
        <p className="flex items-center gap-1.5 text-xs text-gray-700 dark:text-slate-50">
          <span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">
            <HighlightedText
              text={event.summary || t("noTitle")}
              query={query}
            />
          </span>
          {event.status === "cancelled" && (
            <span className="shrink-0 text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-full border border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
              {t("cancelled")}
            </span>
          )}
          {isMultiDay && (
            <span
              className={`shrink-0 text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-full border ${dayCountBadgeClasses}`}
            >
              {dayCount}d
            </span>
          )}
        </p>
        <p className="text-[11px] text-gray-500 dark:text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">
          {dateLabel} · {timeLabel}
          {event.location ? ` · ${event.location}` : ""}
        </p>
      </div>
      {seriesCount ? (
        <span className="z-10 shrink-0 flex items-center gap-1.5 text-gray-500 dark:text-slate-400">
          {providerIcon}
          <span className="text-[10px] leading-none px-1.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700">
            {seriesCount} {seriesCount === 1 ? t("event") : t("events")}
          </span>
          <NextChevron width={9} height={9} />
        </span>
      ) : (
        // Hints that the row expands into its detail card in place, same
        // affordance as the collapsed card in the main day list.
        <span className="z-10 shrink-0 flex items-center gap-1.5 text-gray-400 dark:text-slate-500">
          {providerIcon}
          <DownChevronIcon width={10} height={10} />
        </span>
      )}
    </button>
  );
};

export default SearchEventRow;
