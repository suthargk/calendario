import { useContext, useState } from "react";

import { AccentColorContext } from "../../../App";
import SearchIcon from "../../../assets/icons/SearchIcon";
import SortIcon from "../../../assets/icons/SortIcon";
import SparkleIcon from "../../../assets/icons/SparkleIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { IS_MAC, shortcutLabel } from "../../../utils/platform";
import ToolTip from "../../common/ToolTip";
import useAccentClasses from "../../common/useAccentClasses";
import { openAsk } from "../../AskAI/askEvents";
import { fill } from "../../CreateEvent/repeatLabels";
import RecentSearchesDropdown from "./parts/RecentSearchesDropdown";
import useRecentSearchesDropdown from "./parts/useRecentSearchesDropdown";

const CalendarSearchBar = ({ isSortByAsc, handleSortEvent, onOpenSearch }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const accent = useAccentClasses();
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
        className={`pl-9 ${IS_MAC ? "pr-[136px]" : "pr-[176px]"} py-1.5 border-gray-200 dark:border-slate-700 rounded-xl w-full text-left cursor-text text-gray-400 dark:text-slate-400 font-light text-sm dark:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        <SearchIcon className="text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
        {t("search")}
      </button>

      {/* ⌘K is search's own hint, so clicks on it fall through to the search
          trigger underneath. Ask (⌘J): the AI assistant, beside search rather
          than inside it — typing in Search stays plain search. */}
      <div className="z-10 !border-l-0 pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 flex items-center gap-2">
        <span aria-hidden="true" className="text-[12px] font-medium text-gray-400 dark:text-slate-500">
          {shortcutLabel("K")}
        </span>
        <span aria-hidden="true" className="h-4 w-px bg-gray-200 dark:bg-slate-700" />
        <button
          type="button"
          onClick={() => openAsk()}
          title={fill(t("askButtonHint"), { shortcut: shortcutLabel("J") })}
          className={`pointer-events-auto flex h-6 items-center gap-1 rounded-lg px-2 text-[12px] font-semibold ${accent.soft} ${accent.text} ${accent.focus}`}
        >
          <SparkleIcon width={12} height={12} aria-hidden="true" />
          {t("askShort")}
          <span className="font-medium opacity-70">{shortcutLabel("J")}</span>
        </button>
      </div>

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
