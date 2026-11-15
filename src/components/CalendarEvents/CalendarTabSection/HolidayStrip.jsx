import dayjs from "dayjs";

import HolidayIcon from "../../../assets/icons/HolidayIcon";
import { useTranslation } from "../../../i18n";
import { openHolidays } from "../../Holidays/HolidaysSheet";

// Public holidays that fall on `dayKey` ("YYYY-MM-DD"). Google gives them as
// all-day events whose end date is exclusive.
export const holidaysOn = (holidays, dayKey) =>
  (holidays || []).filter((holiday) => {
    const start = holiday.start?.date || holiday.start?.dateTime?.slice(0, 10);
    const end = holiday.end?.date || holiday.end?.dateTime?.slice(0, 10) || start;
    return start && start <= dayKey && (dayKey < end || start === end);
  });

// The selected day's public holidays, above the Meetings list. (The timeline
// draws them in its "All day" row instead.)
const HolidayStrip = ({ publicHolidays, currentFullDate }) => {
  const { t } = useTranslation();
  const dayKey = dayjs(new Date(currentFullDate.year, currentFullDate.month, currentFullDate.date)).format("YYYY-MM-DD");
  const holidays = holidaysOn(publicHolidays, dayKey);
  if (!holidays.length) return null;

  return (
    <ul aria-label={t("holidays")} className="shrink-0 space-y-1 pb-1.5">
      {holidays.map((holiday) => (
        <li key={holiday.id}>
          {/* Tapping it lists the month's holidays. */}
          <button
            type="button"
            onClick={openHolidays}
            className="flex w-full min-w-0 items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-left text-[12.5px] font-medium text-amber-800 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
          >
          <HolidayIcon width={14} height={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="sr-only">{t("holiday")}: </span>
          <span className="min-w-0 break-words">{holiday.summary || t("noTitle")}</span>
          </button>
        </li>
      ))}
    </ul>
  );
};

export default HolidayStrip;
