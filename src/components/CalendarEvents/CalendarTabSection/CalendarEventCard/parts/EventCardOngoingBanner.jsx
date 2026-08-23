import { useTranslation } from "../../../../../i18n";

const EventCardOngoingBanner = ({ remainingLabel, progressPercent }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-green-500 text-white leading-none animate-flash">
          {t("now")}
        </span>
        <span className="rounded h-0.5 w-0.5 bg-green-600 dark:bg-green-400"></span>
        <span className="text-[10px] font-normal text-green-600 dark:text-green-400">
          {remainingLabel}
        </span>
      </div>
      <div className="flex items-center gap-2 pr-1">
        <div className="flex-1 h-1.5 rounded-full bg-white/70 dark:bg-slate-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-green-500 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="text-[10px] font-normal text-green-600 dark:text-green-400 tabular-nums">
          {progressPercent}%
        </span>
      </div>
    </div>
  );
};

export default EventCardOngoingBanner;
