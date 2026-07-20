import React, { useContext, useEffect, useRef, useState } from 'react';

import { AnimatePresence, motion } from 'framer-motion';

import { AccentColorContext } from '../../../App';
import CloseSolidIcon from '../../../assets/icons/CloseSolidIcon';
import CommandIcon from '../../../assets/icons/CommandIcon';
import SearchIcon from '../../../assets/icons/SearchIcon';
import SortIcon from '../../../assets/icons/SortIcon';
import TimeClockOutlinedIcon from '../../../assets/icons/TimeClockOutlinedIcon';
import { borderColor, outlineColor, subtleBgColor, textColor } from '../../../color';
import { useTranslation } from '../../../i18n';
import HighlightedQueryText from '../../Search/HighlightedQueryText';
import { clearRecentSearches, getRecentSearches, removeRecentSearch } from '../../Search/searchUtils';
import ToolTip from '../../common/ToolTip';

const CalendarSearchBar = ({ isSortByAsc, handleSortEvent, onOpenSearch }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [onSortMouseOver, setOnSortMouseOver] = useState(false);
  // Only populated (and the dropdown below only ever shown) once the user
  // has actually opened it — getRecentSearches() reads localStorage, no
  // need to pay that on every render of the calendar screen.
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  // Which recent-search row Up/Down navigation currently highlights —
  // reset to the top every time the dropdown opens fresh.
  const [activeIndex, setActiveIndex] = useState(0);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  // One entry per rendered row, indexed to match recentSearches — populated
  // via each row's ref callback below, used to scroll the active one into
  // view as activeIndex changes.
  const itemRefs = useRef([]);
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  // A first-time user with no recent searches yet has nothing this dropdown
  // could usefully show — clicking straight into the full search page (the
  // old behavior) serves them better than a click that reveals an empty
  // box.
  const handleTriggerClick = () => {
    const recent = getRecentSearches();
    if (!recent.length) {
      onOpenSearch();
      return;
    }
    setRecentSearches(recent);
    setActiveIndex(0);
    setIsDropdownOpen((prev) => !prev);
  };

  const handleSelectRecent = (recentQuery) => {
    setIsDropdownOpen(false);
    onOpenSearch(recentQuery);
  };

  // Same click-outside pattern as SearchPage's own filter popover (see
  // index.jsx) — the button is excluded from the check so its own onClick
  // (which already toggles isDropdownOpen) doesn't get instantly undone by
  // this listener treating the same click as "outside". Bundled in here too:
  // Up/Down walk the recent-searches list regardless of what currently holds
  // focus (the trigger button stays focused after the opening click, same as
  // a native combobox), Enter activates the highlighted one, Escape closes.
  // activeIndex is a dependency so Enter always reads the current highlight
  // rather than the value from whichever render first attached this
  // listener.
  useEffect(() => {
    if (!isDropdownOpen) return;

    const onPointerDown = (e) => {
      if (
        dropdownRef.current?.contains(e.target) ||
        buttonRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsDropdownOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
      } else if (e.key === "ArrowDown" && recentSearches.length) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % recentSearches.length);
      } else if (e.key === "ArrowUp" && recentSearches.length) {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + recentSearches.length) % recentSearches.length
        );
      } else if (e.key === "Enter" && recentSearches[activeIndex]) {
        e.preventDefault();
        handleSelectRecent(recentSearches[activeIndex]);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDropdownOpen, recentSearches, activeIndex]);

  // Keeps the highlighted row in view as Up/Down moves past the visible
  // (max-h-60, scrollable) portion of the list.
  useEffect(() => {
    if (!isDropdownOpen) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [isDropdownOpen, activeIndex]);

  // recentSearches can shrink from under activeIndex (removing a row via its
  // own "x") — without this it could keep pointing past the new end of the
  // list.
  useEffect(() => {
    setActiveIndex((prev) =>
      recentSearches.length ? Math.min(prev, recentSearches.length - 1) : 0
    );
  }, [recentSearches.length]);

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

      <AnimatePresence>
        {isDropdownOpen && (
          <motion.div
            ref={dropdownRef}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full mt-2 z-20 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-2.5 pt-2">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-slate-400">
                {t("recentSearches")}
              </p>
              <button
                onClick={() => {
                  setRecentSearches(clearRecentSearches());
                  setIsDropdownOpen(false);
                }}
                className={`text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
              >
                {t("clearAll")}
              </button>
            </div>
            <div className="py-1 max-h-60 overflow-y-auto">
              {recentSearches.map((recentQuery, index) => {
                const isActive = index === activeIndex;
                return (
                  <div
                    key={recentQuery}
                    ref={(el) => (itemRefs.current[index] = el)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`flex items-center rounded-lg border ${
                      isActive
                        ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
                        : "border-transparent hover:bg-gray-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <button
                      onClick={() => handleSelectRecent(recentQuery)}
                      className={`flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg ${focusRingClass}`}
                    >
                      <TimeClockOutlinedIcon
                        width={14}
                        height={14}
                        className="shrink-0 text-gray-400 dark:text-slate-400"
                      />
                      <span className="text-sm text-gray-600 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis">
                        <HighlightedQueryText query={recentQuery} />
                      </span>
                    </button>
                    <button
                      onClick={() =>
                        setRecentSearches(removeRecentSearch(recentQuery))
                      }
                      className={`shrink-0 px-2 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 rounded ${focusRingClass}`}
                      aria-label={`${t("cancel")} ${recentQuery}`}
                    >
                      <CloseSolidIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              onClick={() => {
                setIsDropdownOpen(false);
                onOpenSearch();
              }}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left border-t border-gray-100 dark:border-slate-800 text-sm text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
            >
              <SearchIcon width={14} height={14} className="shrink-0 text-gray-400" />
              {t("searchEventsPlaceholder")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CalendarSearchBar;
