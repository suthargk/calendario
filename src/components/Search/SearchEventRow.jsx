import React, { useContext, useMemo } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import GoogleMeetIcon from "../../assets/icons/GoogleMeetIcon";
import NextChevron from "../../assets/icons/NextChevron";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import { bgColor, borderColor, outlineColor, subtleBgColor } from "../../color";
import { useTranslation } from "../../i18n";
import { formatEventDateTime } from "../../utils/timeFormat";
import { getEventStart } from "./searchUtils";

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
  const isAllDay = !event.start?.dateTime;

  const { fullDate, time } = useMemo(
    () => formatEventDateTime(startDateTime, timeFormat),
    [startDateTime, timeFormat],
  );

  const timeLabel = isAllDay ? t("allDay") : time;
  const colorDotClass = bgColor[event.color]?.dark || "bg-blue-500";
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
        <p className="text-sm text-gray-700 dark:text-slate-50 whitespace-nowrap overflow-hidden text-ellipsis">
          <HighlightedText text={event.summary || t("noTitle")} query={query} />
        </p>
        <p className="text-xs text-gray-500 dark:text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">
          {fullDate} · {timeLabel}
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
