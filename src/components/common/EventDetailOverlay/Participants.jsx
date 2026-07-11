import React, { useState } from "react";

import Attendee from "../../CalendarEvents/CalendarTabSection/CalendarEventCard/Attendees/Attendee";
import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import { useTranslation } from "../../../i18n";

const STATUS_STYLES = {
  accepted: {
    className: "text-green-600 dark:text-green-400",
    labelKey: "confirmed",
  },
  declined: {
    className: "text-red-600 dark:text-red-400",
    labelKey: "rsvpNo",
  },
  tentative: {
    className: "text-amber-600 dark:text-amber-400",
    labelKey: "tentative",
  },
};

// Beyond this many, attendees collapse into a "+N More" tile rather than
// pushing the rest of the overlay down an unbounded amount.
const VISIBLE_LIMIT = 4;

const Participants = ({ attendees }) => {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);

  const visibleAttendees = showAll ? attendees : attendees.slice(0, VISIBLE_LIMIT);
  const remainingCount = attendees.length - VISIBLE_LIMIT;

  return (
    <div className="space-y-2">
      <h2 className="font-medium text-xs flex items-center gap-1.5">
        <AttendeeOutlineIcon
          width={13}
          height={13}
          className="text-gray-500 dark:text-slate-400"
        />
        <span>
          {t("attendees")} ({attendees.length})
        </span>
      </h2>
      <div className="flex flex-wrap gap-2">
        {visibleAttendees.map((participant) => {
          const status = STATUS_STYLES[participant.responseStatus];
          const name = participant.displayName || participant.email;

          return (
            <div
              key={participant.email}
              className="w-14 shrink-0 flex flex-col items-center text-center"
            >
              {/* Attendee has a built-in -mr-2 for its usual overlapping
                  avatar-stack use — cancel that here since this is a plain
                  grid, not a stack. */}
              <div className="mr-2">
                <Attendee user={participant} AttendeeColor={participant.color} />
              </div>
              <p className="w-full text-[11px] text-gray-700 dark:text-slate-200 truncate mt-1">
                {participant.self ? t("you") : name}
              </p>
              {status && (
                <p className={`text-[10px] truncate w-full ${status.className}`}>
                  {t(status.labelKey)}
                </p>
              )}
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
            className="w-14 shrink-0 flex flex-col items-center text-center"
          >
            <div className="mr-2 w-[26px] h-[26px] rounded-full flex items-center justify-center text-[10px] font-medium bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300">
              +{remainingCount}
            </div>
            <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">
              {t("more")}
            </p>
          </button>
        )}
      </div>
    </div>
  );
};

export default Participants;
