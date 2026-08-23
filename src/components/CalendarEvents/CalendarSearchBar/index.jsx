import { useContext, useState } from "react";

import { AccentColorContext } from "../../../App";
import CommandIcon from "../../../assets/icons/CommandIcon";
import SearchIcon from "../../../assets/icons/SearchIcon";
import SortIcon from "../../../assets/icons/SortIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import ToolTip from "../../common/ToolTip";
import RecentSearchesDropdown from "./parts/RecentSearchesDropdown";
import useRecentSearchesDropdown from "./parts/useRecentSearchesDropdown";

const CalendarSearchBar = ({ isSortByAsc, handleSortEvent, onOpenSearch }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [onSortMouseOver, setOnSortMouseOver] = useState(false);
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  const {
    isDropdownOpen,
    setIsDropdownOpen,
    recentSearches,
    setRecentSearches,
    activeIndex,
    setActiveIndex,
    dropdownRef,
    buttonRef,
    itemRefs,
    handleTriggerClick,
    handleSelectRecent,
  } = useRecentSearchesDropdown(onOpenSearch);

  return (
    <div className="w-full flex items-center relative divide-x dark:divide-slate-700">
      {/* Not a real input — searching happens on the dedicated search page,
          this only triggers it (as does Cmd/Ctrl+K, handled in CalendarApp).
          A click with recent searches on hand opens the dropdown below
          instead of jumping straight to that page (see handleTriggerClick). */}
      <button
        ref={buttonRef}
        onClick={handleTriggerClick}
        aria-expanded={isDropdownOpen}
        style={{ borderWidth: 1, paddingBottom: "5px", paddingTop: "5px" }}
        className={`pl-9 pr-10 py-1.5 border-gray-200 dark:border-slate-700 rounded-xl w-full text-left cursor-text text-gray-400 dark:text-slate-400 font-light text-sm dark:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        <SearchIcon className="text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
        {t("search")}
        <span className="flex gap-0.5 items-center justify-center absolute right-11 top-1/2 -translate-y-1/2 text-gray-400">
          <span className="bg-gray-100 p-1 rounded dark:bg-slate-700">
            <CommandIcon width={12} height={12} />
          </span>
          <span className="text-[12px] dark:bg-slate-700 flex justify-center items-center text-sm bg-gray-100 p-1 leading-none rounded w-[20px] h-[20px]">
            K
          </span>
        </span>
      </button>

      <button
        className={`z-10 w-9 absolute right-0 pl-1 h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        onMouseEnter={() => setOnSortMouseOver(true)}
        onMouseLeave={() => setOnSortMouseOver(false)}
        onFocus={() => setOnSortMouseOver(true)}
        onBlur={() => setOnSortMouseOver(false)}
        onClick={handleSortEvent}
      >
        <SortIcon
          className={`text-gray-400 ${isSortByAsc ? "rotate-0" : "rotate-180"}`}
        />
        {onSortMouseOver && (
          <ToolTip width="w-8" text={t("sortByTime")} parentDivClass="-right-3" />
        )}
      </button>

      <RecentSearchesDropdown
        isDropdownOpen={isDropdownOpen}
        dropdownRef={dropdownRef}
        recentSearches={recentSearches}
        setRecentSearches={setRecentSearches}
        activeIndex={activeIndex}
        setActiveIndex={setActiveIndex}
        itemRefs={itemRefs}
        setIsDropdownOpen={setIsDropdownOpen}
        handleSelectRecent={handleSelectRecent}
        onOpenSearch={onOpenSearch}
        accentColor={accentColor}
        focusRingClass={focusRingClass}
        t={t}
      />
    </div>
  );
};

export default CalendarSearchBar;
