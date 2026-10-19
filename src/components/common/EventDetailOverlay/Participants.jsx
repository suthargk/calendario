import { useState } from "react";

import { useTranslation } from "../../../i18n";
import GuestAvatar from "../../CreateEvent/parts/GuestAvatar";
import useAccentClasses from "../useAccentClasses";
import { DetailGroup, DetailSection } from "./detailUi";

const STATUS_STYLES = {
  accepted: { dot: "bg-green-500", labelKey: "rsvpStatusAccepted" },
  declined: { dot: "bg-red-500", labelKey: "rsvpStatusDeclined" },
  tentative: { dot: "bg-amber-500", labelKey: "rsvpStatusTentative" },
  needsAction: { dot: "bg-gray-300 dark:bg-slate-500", labelKey: "rsvpStatusNeedsAction" },
};

// Beyond this many, the rest fold behind a "See all" row rather than pushing
// the page down an unbounded amount.
const VISIBLE_LIMIT = 5;

const Participants = ({ attendees }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [showAll, setShowAll] = useState(false);

  const visibleAttendees = showAll ? attendees : attendees.slice(0, VISIBLE_LIMIT);
  const remainingCount = attendees.length - VISIBLE_LIMIT;

  return (
    <DetailSection title={t("guests")} count={attendees.length}>
      <DetailGroup>
        {visibleAttendees.map((guest) => {
          const status = STATUS_STYLES[guest.responseStatus] || STATUS_STYLES.needsAction;
          const name = guest.displayName || guest.email;
          // One tag at most, so a long address keeps its room; "You" moves
          // to the line beneath when the organizer tag takes the spot.
          const tag = guest.organizer ? t("organizer") : guest.self ? t("you") : null;
          const subtitle = [guest.displayName && guest.email, guest.organizer && guest.self && t("you")]
            .filter(Boolean)
            .join(" · ");

          return (
            <div key={guest.email} className="flex items-center gap-3 px-3 py-2">
              <GuestAvatar email={guest.email || name} name={name} />
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[13px] text-gray-900 dark:text-slate-50">
                    {name}
                  </span>
                  {tag && (
                    <span
                      className={`shrink-0 rounded px-1.5 py-px text-[10px] font-medium ${accent.soft} ${accent.text}`}
                    >
                      {tag}
                    </span>
                  )}
                </span>
                {subtitle && (
                  <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                    {subtitle}
                  </span>
                )}
              </span>
              <span
                title={t(status.labelKey)}
                className="flex shrink-0 items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                {t(status.labelKey)}
              </span>
            </div>
          );
        })}

        {!showAll && remainingCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowAll(true);
            }}
            className={`flex w-full items-center justify-center px-3 py-2 text-[12px] font-semibold transition-colors hover:bg-gray-50 dark:hover:bg-slate-700/50 ${accent.text}`}
          >
            {t("seeAll")} (+{remainingCount})
          </button>
        )}
      </DetailGroup>
    </DetailSection>
  );
};

export default Participants;
