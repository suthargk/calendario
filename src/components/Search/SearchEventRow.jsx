import React, { useMemo } from "react";

import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import GmailIcon from "../../assets/icons/GmailIcon";
import NextChevron from "../../assets/icons/NextChevron";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import { bgColor } from "../../color";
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
// navigating the calendar.
const SearchEventRow = ({
  event,
  query = "",
  isActive,
  onSelect,
  rowRef,
  seriesCount,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();

  const startDateTime = getEventStart(event);
  const isAllDay = !event.start?.dateTime;

  const { fullDate, time } = useMemo(
    () => formatEventDateTime(startDateTime, timeFormat),
    [startDateTime, timeFormat]
  );

  const timeLabel = isAllDay ? t("allDay") : time;
  const colorDotClass = bgColor[event.color]?.dark || "bg-blue-500";
  const providerIcon =
    event.provider === "outlook" ? (
      <OutlookIcon width={12} height={12} className="shrink-0" />
    ) : (
      <GmailIcon width={12} height={9} className="shrink-0" />
    );

  return (
    <button
      ref={rowRef}
      onClick={() => onSelect(event)}
      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400 ${
        isActive
          ? "bg-gray-100 dark:bg-slate-700"
          : "hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      <span
        className={`shrink-0 w-2 h-2 rounded-full ${colorDotClass}`}
      ></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-700 dark:text-slate-50 whitespace-nowrap overflow-hidden text-ellipsis">
          <HighlightedText text={event.summary || t("noTitle")} query={query} />
        </p>
        <p className="text-xs text-gray-500 dark:text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">
          {fullDate} · {timeLabel}
          {event.location ? ` · ${event.location}` : ""}
        </p>
      </div>
      {seriesCount ? (
        <span className="shrink-0 flex items-center gap-1.5 text-gray-500 dark:text-slate-400">
          {providerIcon}
          <span className="text-[10px] leading-none px-1.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700">
            {seriesCount} {t("events")}
          </span>
          <NextChevron width={9} height={9} />
        </span>
      ) : (
        // Hints that the row expands into its detail card in place, same
        // affordance as the collapsed card in the main day list.
        <span className="shrink-0 flex items-center gap-1.5 text-gray-400 dark:text-slate-500">
          {providerIcon}
          <DownChevronIcon width={10} height={10} />
        </span>
      )}
    </button>
  );
};

export default SearchEventRow;
