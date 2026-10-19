import { useContext } from "react";

import { AccentColorContext } from "../../../../../App";
import { ringColor } from "../../../../../color";
import { useTranslation } from "../../../../../i18n";
import useAccentClasses from "../../../../common/useAccentClasses";
import ProviderIcon from "./ProviderIcon";

// Same card surface as CalendarInfoTrigger / EventCardDetail, so the sections
// of the popup read as one stack. -mx-2 matches their bleed.
export const POPUP_CARD_CLASS =
  "-mx-2 rounded-xl bg-white p-3 shadow dark:border dark:border-slate-600 dark:bg-slate-700";

// The event's title block for the popup, where the card's own frame and
// chevron aren't wanted. `data-popup-title` lets the overlay notice when it
// has scrolled away (see EventSheetView), to show the title in its header.
export const PopupHeader = ({ provider, summary, start, startTimeFormat, endTimeFormat }) => {
  const { t } = useTranslation();

  return (
    <div data-popup-title className="-mx-2 flex items-start gap-3 pr-7">
      <ProviderIcon provider={provider} size={26} />
      <div className="min-w-0">
        <h2 className="break-words text-[14px] leading-tight text-gray-900 dark:text-slate-50">
          {summary || t("noTitle")}
        </h2>
        <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">
          {start.dateTime
            ? `${startTimeFormat.time} – ${endTimeFormat.time}`
            : t("allDay")}
        </p>
      </div>
    </div>
  );
};

// Around the opened event's own cards when it's one of several at the same
// time, so they read as "this event" and the other events listed below them
// clearly as something else. The cards keep their -mx-2 bleed, so the
// frame's side padding is 8px more than the 10px gap it leaves around them —
// the same gap as above (under the badge) and below.
export const SelectedEventFrame = ({ children }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  const ring = ringColor[accentColor] || ringColor.blue;

  return (
    <section
      aria-label={t("thisEvent")}
      className={`-mx-4 rounded-2xl px-[18px] pb-2.5 pt-2.5 ring-1 ring-inset ${ring.light} dark:ring-white/10 ${accent.tint}`}
    >
      <span
        className={`mb-2.5 -ml-2 inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide ${accent.solid}`}
      >
        <span className="h-1 w-1 rounded-full bg-white/80" />
        {t("thisEvent")}
      </span>
      <div className="space-y-3">{children}</div>
    </section>
  );
};
