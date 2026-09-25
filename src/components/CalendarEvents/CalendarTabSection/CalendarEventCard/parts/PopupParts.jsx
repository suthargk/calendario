import { useTranslation } from "../../../../../i18n";
import ProviderIcon from "./ProviderIcon";

// Same card surface as CalendarInfoTrigger / EventCardDetail, so the sections
// of the popup read as one stack. -mx-2 matches their bleed.
export const POPUP_CARD_CLASS =
  "-mx-2 rounded-xl bg-white p-3 shadow dark:border dark:border-slate-600 dark:bg-slate-700";

// The event's title block for the popup, where the card's own frame and
// chevron aren't wanted.
export const PopupHeader = ({ provider, summary, start, startTimeFormat, endTimeFormat }) => {
  const { t } = useTranslation();

  return (
    <div className="-mx-2 flex items-start gap-3 pr-7">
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
