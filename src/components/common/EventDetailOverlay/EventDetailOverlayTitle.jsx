import React, { useContext } from "react";
import { AccentColorContext } from "../../../App";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import QuestionMark from "../../../assets/icons/QuestionMark";
import { attendeeBgColor, textColor } from "../../../color";
import useCalendarInfo, { getCalendarDisplayName } from "../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../i18n";
import { generateUserProfile } from "../../../store/reducers/utils";

// Cancelled is handled entirely by the status banner below this block, not
// duplicated here as a small pill too.
const STATUS_STYLES = {
  confirmed: {
    className: "text-green-700 bg-green-50 dark:bg-green-500/10 dark:text-green-400",
    Icon: CheckedRoundedIcon,
    labelKey: "confirmed",
  },
  tentative: {
    className: "text-amber-700 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
    Icon: QuestionMark,
    labelKey: "tentative",
  },
};

const EventDetailOverlayTitle = ({
  summary,
  organizer,
  meetingStatus,
  calendarId,
  provider,
  accountId,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  // A cancelled-occurrence skeleton reaches this overlay with no organizer
  // at all (see hydrateCancelledEvents in Search/searchUtils/eventHelpers.js)
  // — the whole "by <organizer>" row is skipped below when there's no name.
  const organizerName = organizer?.displayName || organizer?.email || "";
  const initials = organizerName ? generateUserProfile(organizerName) : "";
  const status = STATUS_STYLES[meetingStatus];
  const calendar = useCalendarInfo(calendarId, provider, accountId);
  // getCalendarDisplayName already returns the full "Primary Calendar"
  // phrase for a default/unnamed calendar — only append the generic word
  // "Calendar" when showing an actual custom name, otherwise this doubles
  // up into "Primary Calendar Calendar".
  const calendarDisplayName = calendar ? getCalendarDisplayName(calendar, t) : "";
  const calendarLabel =
    calendar && calendarDisplayName !== t("primaryCalendar")
      ? `${calendarDisplayName} ${t("calendar")}`
      : calendarDisplayName;

  // Dialed back with bg-opacity rather than the fully-saturated shade —
  // shared by the icon box, avatar, and "Organizer" pill.
  const accentBadgeClassName = `bg-opacity-60 dark:bg-opacity-60 ${attendeeBgColor[accentColor].light} ${attendeeBgColor[accentColor].darkMode} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.dark}`;

  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-3">
        <div className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center ${accentBadgeClassName}`}>
          <CalendarIcon width={22} height={22} />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-lg font-semibold leading-snug break-words dark:text-slate-50">
            {summary ? summary : t("noTitle")}
          </h1>

          {organizerName && (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="shrink-0 text-xs text-gray-500 dark:text-slate-400">{t("by")}</span>
              {initials && (
                <div
                  className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-medium uppercase ${accentBadgeClassName}`}
                >
                  {initials}
                </div>
              )}
              <span className="min-w-0 text-xs text-gray-700 dark:text-slate-200 truncate">
                {organizerName}
              </span>
              <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full ${accentBadgeClassName}`}>
                {t("organizer")}
              </span>
            </div>
          )}
        </div>
      </div>

      {(status || calendar) && (
        <div className="flex items-center justify-between gap-2">
          {status ? (
            <span
              className={`shrink-0 capitalize inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${status.className}`}
            >
              <status.Icon width={10} height={10} />
              {t(status.labelKey)}
            </span>
          ) : (
            <span />
          )}

          {calendar && (
            <span className="min-w-0 flex items-center gap-1.5 text-xs text-gray-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: calendar.backgroundColor || "#4285F4" }}
              />
              <span className="min-w-0 truncate">{calendarLabel}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default EventDetailOverlayTitle;
