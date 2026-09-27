import React from "react";
import CalendarSecondaryIcon from "../../../assets/icons/CalendarSecondaryIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import useCalendarInfo, { getCalendarDisplayName } from "../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../i18n";
import { getSystemTimeZone } from "../../../utils/timeFormat";

// Times are always displayed in the viewer's local time (see the
// "allTimesLocal" note shown elsewhere), so this shows the *viewer's*
// timezone rather than re-deriving the event's original zone.
const getGmtLabel = () => {
  const offsetMinutes = -new Date().getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, "0");
  const minutes = String(abs % 60).padStart(2, "0");
  return `GMT ${sign}${hours}:${minutes}`;
};

const CalendarTimezoneFooter = ({ calendarId, provider, accountId }) => {
  const { t } = useTranslation();
  const calendar = useCalendarInfo(calendarId, provider, accountId);

  return (
    <div className="grid grid-cols-2 divide-x divide-gray-200 dark:divide-slate-700">
      <div className="min-w-0 space-y-1 pr-3">
        <div className="flex items-center gap-1.5">
          <CalendarSecondaryIcon
            width={13}
            height={13}
            className="shrink-0 text-gray-400 dark:text-slate-400"
          />
          <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-slate-400">
            {t("calendar")}
          </p>
        </div>
        {calendar ? (
          <p className="text-xs text-gray-700 dark:text-slate-300 flex items-center gap-1.5 truncate">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: calendar.backgroundColor || "#4285F4" }}
            />
            <span className="truncate">{getCalendarDisplayName(calendar, t)}</span>
          </p>
        ) : (
          <p className="text-xs text-gray-400 dark:text-slate-400">—</p>
        )}
      </div>
      <div className="min-w-0 space-y-1 pl-3">
        <div className="flex items-center gap-1.5">
          <GlobeOutlineIcon
            width={13}
            height={13}
            className="shrink-0 text-gray-400 dark:text-slate-400"
          />
          <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-slate-400">
            {t("timeZone")}
          </p>
        </div>
        <p className="text-xs text-gray-700 dark:text-slate-300">{getGmtLabel()}</p>
        <p className="text-[11px] text-gray-400 dark:text-slate-400 truncate">
          {getSystemTimeZone()}
        </p>
      </div>
    </div>
  );
};

export default CalendarTimezoneFooter;
