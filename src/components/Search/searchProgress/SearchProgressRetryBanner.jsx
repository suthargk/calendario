import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const SearchProgressRetryBanner = ({ onRetry, accentColor }) => {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2">
      <span className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
        <AlertCircleIcon
          width={16}
          height={16}
          className="shrink-0 text-amber-500 dark:text-amber-400"
        />
        {t("someCalendarsCouldntBeSearched")}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className={`shrink-0 flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} rounded`}
      >
        {t("retryFailed")}
        <RefreshIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default SearchProgressRetryBanner;
