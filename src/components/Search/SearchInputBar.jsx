import { AnimatePresence, motion } from "framer-motion";

import SearchIcon from "../../assets/icons/SearchIcon";
import FilterPanel from "./FilterPanel";
import SearchChipInputRow from "./SearchChipInputRow";
import SearchInputActionButtons from "./SearchInputActionButtons";

// The search box itself (icon, chip/input row, action buttons) plus the
// FilterPanel popover anchored under it. Floats the popover over the
// browse/results content below rather than pushing it down — see
// useKeyboardNav's click-outside and Escape handling. `layout`: the search
// box above can grow (chip row wrapping onto extra lines) without any
// animation of its own, but since this panel is anchored to top: 100% of
// that box, its offset still changes when that happens — layout makes
// framer-motion glide this panel to the new position instead of snapping
// there in the same frame.
const SearchInputBar = (props) => {
  const {
    isQueryTooLongForIcon,
    isFilterPanelOpen,
    setIsFilterPanelOpen,
    focusRingClass,
    query,
    onQueryChange,
    filterableSources,
    selectedCalendarKeys,
    onToggleCalendarKey,
    onClearCalendars,
    resultCount,
    searchBoxRef,
    filterPanelRef,
  } = props;

  return (
    <div className="relative">
      <label
        ref={searchBoxRef}
        htmlFor="search-events-input"
        className="relative block"
      >
        {!isQueryTooLongForIcon && (
          <SearchIcon className="text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
        )}
        <SearchChipInputRow {...props} />
        <SearchInputActionButtons {...props} />
      </label>

      <AnimatePresence>
        {isFilterPanelOpen && (
          <motion.div
            ref={filterPanelRef}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full z-30"
          >
            <FilterPanel
              query={query}
              onQueryChange={onQueryChange}
              sources={filterableSources}
              selectedCalendarKeys={selectedCalendarKeys}
              onToggleCalendarKey={onToggleCalendarKey}
              onClearCalendars={onClearCalendars}
              focusRingClass={focusRingClass}
              resultCount={resultCount}
              onClose={() => setIsFilterPanelOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SearchInputBar;
