import { setSingleChip } from "./filterPanel/filterPanelConstants";
import { SEARCH_QUICK_TABS } from "./searchPageConstants";

// The date tabs between the search bar and the list (Upcoming / Today /
// Tomorrow / This week / Past). The active tab is read back off the filters'
// own `when:` value rather than kept as state, so a date picked in the
// filter panel, or undone, moves the highlight too. A `when:`
// value no tab covers (next week, a custom range) leaves none highlighted.
const SearchQuickTabs = ({
  filterQuery,
  filterChips,
  handleFilterQueryChange,
  inputRef,
  handleChipRowKeyDown,
  focusRingClass,
  t,
}) => {
  const whenChips = filterChips.filter((chip) => chip.field === "when");
  const whenValue = whenChips[0]?.value.toLowerCase() || null;
  const activeTabId = SEARCH_QUICK_TABS.find((tab) =>
    whenValue === null
      ? tab.when === null
      : tab.when === whenValue || tab.matches?.includes(whenValue),
  )?.id;

  const selectTab = (tab) => {
    if (tab.id !== activeTabId) {
      handleFilterQueryChange(
        setSingleChip(filterQuery, "when", tab.when || "", whenChips),
      );
    }
    inputRef.current?.focus();
  };

  return (
    // Bleeds past the app's 13px padding so its divider runs edge to edge,
    // matching the search bar above. overflow-x-auto is the fallback for
    // languages whose labels don't fit the popup's width.
    <div
      onKeyDown={handleChipRowKeyDown}
      className="-mx-[13px] px-2 py-2 flex items-center gap-0.5 overflow-x-auto border-b border-gray-100 dark:border-slate-800"
    >
      {SEARCH_QUICK_TABS.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => selectTab(tab)}
            className={`shrink-0 h-7 px-2 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors duration-150 ${focusRingClass} ${
              isActive
                ? "bg-gray-100 border-gray-200 text-gray-900 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                : "border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60"
            }`}
          >
            {t(tab.labelKey)}
          </button>
        );
      })}
    </div>
  );
};

export default SearchQuickTabs;
