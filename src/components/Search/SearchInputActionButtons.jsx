import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import FilterIcon from "../../assets/icons/FilterIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import { bgColor, borderColor, subtleBgColor, textColor } from "../../color";

// The header's trailing controls: a spinner while the remote search runs
// (or a clear button once there's typed text), then the Filters button.
const SearchInputActionButtons = ({
  isRemoteLoading,
  query,
  trimmedQuery,
  pushUndoSnapshot,
  setQuery,
  inputRef,
  t,
  focusRingClass,
  filterButtonRef,
  isFilterPanelOpen,
  setIsFilterPanelOpen,
  activeFilterCount,
  accentColor,
}) => {
  const isHighlighted = isFilterPanelOpen || activeFilterCount > 0;

  return (
    <div className="shrink-0 h-8 flex items-center gap-1">
      {isRemoteLoading ? (
        <SpinnerIcon className="w-3.5 h-3.5 mx-1 animate-spin text-gray-400 dark:text-slate-400" />
      ) : query ? (
        <button
          type="button"
          onClick={() => {
            // Clears just the typed text; filters stay.
            pushUndoSnapshot(trimmedQuery);
            setQuery("");
            inputRef.current?.focus();
          }}
          aria-label={t("clearSearch")}
          className={`w-7 h-7 shrink-0 flex items-center justify-center rounded-lg border transition-colors duration-150 border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 ${focusRingClass}`}
        >
          <CloseSolidIcon className="w-3 h-3" />
        </button>
      ) : null}
      <button
        ref={filterButtonRef}
        type="button"
        onClick={() => setIsFilterPanelOpen((prev) => !prev)}
        aria-expanded={isFilterPanelOpen}
        aria-controls="search-filter-panel"
        className={`h-7 flex items-center gap-1 pl-1.5 pr-2 rounded-lg border text-[11px] font-semibold transition-colors duration-150 ${focusRingClass} ${
          isHighlighted
            ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
            : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:bg-slate-800"
        }`}
      >
        <FilterIcon className="w-3.5 h-3.5 shrink-0" />
        {t("filters")}
        {activeFilterCount > 0 && (
          <span
            className={`min-w-[14px] h-3.5 px-1 flex items-center justify-center rounded-full text-[9px] leading-none font-semibold text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode}`}
          >
            {activeFilterCount}
          </span>
        )}
      </button>
    </div>
  );
};

export default SearchInputActionButtons;
