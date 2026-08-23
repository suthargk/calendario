import CalendarIcon from "../../../../../assets/icons/CalendarIcon";
import NextChevron from "../../../../../assets/icons/NextChevron";

const CalendarInfoTrigger = ({
  onOpen,
  calendarName,
  providerShortLabel,
  accountEmail,
  ProviderIcon,
  t,
}) => {
  return (
    // -mx-2 wrapper bleeds to the same width as EventCardDetail's card
    <div className="-mx-2">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpen(true);
        }}
        className="flex w-full items-center gap-2.5 rounded-xl bg-white p-3 text-left shadow transition-colors hover:bg-gray-50 dark:border dark:border-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600/60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white dark:bg-blue-600">
          <CalendarIcon width={16} height={16} />
        </span>
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block text-xs font-semibold text-gray-900 dark:text-slate-50">
            {t("calendar")}
          </span>
          <span className="block truncate text-xs font-light text-gray-700 dark:text-slate-200">
            {calendarName}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
            <ProviderIcon width={10} height={10} className="shrink-0" />
            <span className="min-w-0 truncate">
              {providerShortLabel}
              {accountEmail ? ` · ${accountEmail}` : ""}
            </span>
          </span>
        </span>
        <NextChevron className="w-2.5 h-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
      </button>
    </div>
  );
};

export default CalendarInfoTrigger;
