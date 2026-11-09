import { useMemo, useSyncExternalStore } from "react";

import dayjs from "dayjs";
import { AnimatePresence, motion, useDragControls } from "framer-motion";

import {
  getCachedMonthEvents,
  getMonthCacheRevision,
  subscribeMonthCache,
} from "../../store/services/monthEvents";

import { DISMISS_DRAG_PX } from "../CreateEvent/parts/SheetFrame";
import FilterPanel from "./FilterPanel";
import { collectPeople } from "./filterPanel/people";

// The filter sheet as an overlay on everything below the search header: a
// dimmed backdrop, and the sheet sliding up from the bottom to just under
// the header. Bleeds past the app's 13px padding on the sides and bottom so
// it reaches the window's edges. A click on the backdrop closes it — that's
// usePageDismissEffects' outside-click handling, since the backdrop sits
// outside filterPanelRef.
// How many months either side of today the "With" suggestions look through
// in the month cache.
const SUGGESTION_MONTHS = 6;

const FilterSheet = ({
  isFilterPanelOpen,
  setIsFilterPanelOpen,
  filterPanelRef,
  filterQuery,
  handleFilterQueryChange,
  filterableSources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onOnlyCalendarKey,
  onClearCalendars,
  openSettingsFromFilters,
  initialFilterTab,
  focusRingClass,
  resultCount,
  isSearching,
  confirmedEventList,
  remoteResults,
}) => {
  // Who the "With" field can suggest: everyone on the events loaded so far —
  // the month on screen, the current search's results, and whatever months
  // around today are already in the month cache (so suggestions work before
  // any search has run). `revision` stands for the cache's contents.
  // Dragged by its handle only (dragListener off), so scrolling and
  // clicking inside never move it; pulled far enough down, it closes, like
  // the app's other sheets.
  const dragControls = useDragControls();
  const revision = useSyncExternalStore(subscribeMonthCache, getMonthCacheRevision);
  const people = useMemo(() => {
    const today = dayjs();
    const cached = [];
    for (let offset = -SUGGESTION_MONTHS; offset <= SUGGESTION_MONTHS; offset++) {
      const month = today.add(offset, "month");
      cached.push(...(getCachedMonthEvents(month.year(), month.month())?.confirmed || []));
    }
    return collectPeople([...(confirmedEventList || []), ...(remoteResults || []), ...cached]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmedEventList, remoteResults, revision]);

  return (
    <AnimatePresence>
      {isFilterPanelOpen && (
        <>
          <motion.div
            key="filter-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute -left-[13px] -right-[13px] top-0 -bottom-[13px] z-30 bg-black/40 dark:bg-black/50"
          />
          <motion.div
            key="filter-sheet"
            ref={filterPanelRef}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > DISMISS_DRAG_PX) setIsFilterPanelOpen(false);
            }}
            className="absolute -left-[13px] -right-[13px] top-2.5 -bottom-[13px] z-40"
          >
            <FilterPanel
              query={filterQuery}
              onQueryChange={handleFilterQueryChange}
              sources={filterableSources}
              selectedCalendarKeys={selectedCalendarKeys}
              onToggleCalendarKey={onToggleCalendarKey}
              onOnlyCalendarKey={onOnlyCalendarKey}
              onClearCalendars={onClearCalendars}
              onConnectCalendar={openSettingsFromFilters}
              initialTab={initialFilterTab}
              onGrabStart={(e) => dragControls.start(e)}
              focusRingClass={focusRingClass}
              resultCount={resultCount}
              isSearching={isSearching}
              people={people}
              onClose={() => setIsFilterPanelOpen(false)}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default FilterSheet;
