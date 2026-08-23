import { getCalendarDisplayName } from "../../../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../../../i18n";
import VideoCameraIcon from "../../../../../assets/icons/VideoCameraIcon";
import Attendees from "../Attendees";

const EventCardCalendarAttendeesRow = ({ calendar, isOpen, attendees, hangoutLink }) => {
  const { t } = useTranslation();

  return (
    <>
      {calendar && !isOpen && (
        <div className="flex">
          <span className="max-w-full inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-700 shadow-sm text-[10px] font-medium text-gray-700 dark:text-slate-200">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: calendar.backgroundColor || "#4285F4" }}
            />
            <span className="min-w-0 truncate">
              {getCalendarDisplayName(calendar, t)}
            </span>
          </span>
        </div>
      )}
      {attendees && !isOpen && (
        <div className="flex items-center gap-2 justify-between">
          <Attendees attendees={attendees} className="shadow" />
          {hangoutLink && !isOpen && (
            <a
              href={hangoutLink}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full bg-black text-white hover:bg-zinc-900 dark:bg-slate-600 dark:hover:bg-slate-500 transition-colors duration-200"
            >
              <VideoCameraIcon width={14} height={14} />
              {t("join")}
            </a>
          )}
        </div>
      )}
    </>
  );
};

export default EventCardCalendarAttendeesRow;
