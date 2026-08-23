import DownChevronIcon from "../../../../../assets/icons/DownChevronIcon";
import GoogleMeetIcon from "../../../../../assets/icons/GoogleMeetIcon";
import OutlookIcon from "../../../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../../../assets/icons/ZoomIcon";
import { bgColor, borderColor, HeadingTextColor, subtleBgColor, textColor } from "../../../../../color";
import { useTranslation } from "../../../../../i18n";

const EventCardHeaderRow = ({
  provider,
  summary,
  color,
  startsInLabel,
  start,
  startTimeFormat,
  endTimeFormat,
  isCrossDay,
  isOpen,
  eventDescription,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex justify-between items-start gap-1">
      <div className="space-y-0.5 overflow-hidden">
        <div className="flex items-center gap-1.5">
          {provider === "outlook" ? (
            <OutlookIcon width={14} height={14} className="shrink-0" title="Outlook" />
          ) : provider === "zoom" ? (
            <ZoomIcon width={14} height={14} className="shrink-0" title="Zoom" />
          ) : (
            <GoogleMeetIcon width={14} height={14} className="shrink-0" title="Google Meet" />
          )}
          <h2
            title={summary}
            className={`text-sm dark:text-slate-50 ${HeadingTextColor[color]} whitespace-nowrap overflow-hidden text-ellipsis min-w-0`}
          >
            {summary || t("noTitle")}
          </h2>
          {startsInLabel && (
            <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-500 text-white leading-none">
              {startsInLabel}
            </span>
          )}
        </div>
        <p
          className={`text-xs opacity-75 dark:opacity-100 ${textColor[color].darkest} dark:text-slate-400 flex items-center gap-1.5`}
        >
          {start.dateTime ? (
            <>
              <span>
                {startTimeFormat.time} - {endTimeFormat.time}
              </span>
              {isCrossDay && (
                <span
                  className={`shrink-0 inline-flex items-center px-1.5 rounded-full text-[10px] font-medium border ${subtleBgColor[color].light} ${subtleBgColor[color].darkMode.dark} ${borderColor[color].dark} ${borderColor[color].darkMode.dark} ${textColor[color].dark}`}
                >
                  {endTimeFormat.shortDate}
                </span>
              )}
            </>
          ) : (
            t("allDay")
          )}
        </p>
        {isOpen && (
          <p
            className={`text-xs opacity-75 dark:opacity-100 ${textColor[color].darkest} dark:text-slate-400`}
            dangerouslySetInnerHTML={{ __html: eventDescription }}
          />
        )}
      </div>
      <div
        className={`rounded-full duration-300 ${
          isOpen
            ? "rotate-180 text-white dark:bg-slate-700 " + bgColor[color].dark
            : "rotate-0 bg-white dark:bg-slate-700 dark:text-slate-50 " +
              textColor[color].darkest
        } shadow  p-0.5 flex justify-center items-center `}
      >
        <DownChevronIcon width={16} height={16} />
      </div>
    </div>
  );
};

export default EventCardHeaderRow;
