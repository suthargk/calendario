import { AnimatePresence, motion } from "framer-motion";

import CalendarIcon from "../../assets/icons/CalendarIcon";
import CalendarEventCard from "../CalendarEvents/CalendarTabSection/CalendarEventCard";
import { eventKeyOf } from "./searchPageConstants";
import SearchEventRow from "./SearchEventRow";

// Renders a plain (non-series) result: its normal row, or — while it's the
// expanded one — the same full detail card the main day list uses in place
// of the row, with a small link back to the old behavior (jumping to the
// event's date on the calendar).
const SearchResultRow = ({
  event,
  index,
  openEventKey,
  expandedCardRef,
  activeRowRef,
  activeIndex,
  isSearching,
  highlightQuery,
  focusRingClass,
  handleSelectEvent,
  handleToggleEventDetail,
  setIsEventSectionLoading,
  inputRef,
  isSearchResultPast,
  t,
}) => {
  const key = eventKeyOf(event);
  const isExpanded = key === openEventKey;

  return (
    <AnimatePresence
      key={key}
      mode="wait"
      initial={false}
      // With mode="wait", the detail card doesn't actually mount until the
      // clicked row's exit animation finishes (~150ms after the click) — an
      // effect keyed on openEventKey fires immediately on click instead,
      // well before that node exists, so it can never find anything to
      // focus. onExitComplete is framer-motion's own signal for "the
      // outgoing child is gone, the incoming one is about to render" — the
      // rAF gives React one extra tick to finish mounting it before we grab
      // focus. expandedCardRef.current is null whenever there's nothing to
      // focus (e.g. this fired because a card just collapsed back to its
      // row), so the call is a no-op then.
      onExitComplete={() => {
        requestAnimationFrame(() => {
          expandedCardRef.current?.focus({ preventScroll: true });
        });
      }}
    >
      {isExpanded ? (
        <motion.div
          key="detail"
          ref={expandedCardRef}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className={`space-y-1.5 rounded-xl ${focusRingClass}`}
        >
          <button
            type="button"
            onClick={() => handleSelectEvent(event)}
            className={`w-full flex items-center justify-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 ${focusRingClass}`}
          >
            <CalendarIcon width={12} height={12} className="shrink-0" />
            {t("goToDateInCalendar")}
          </button>
          <CalendarEventCard
            event={event}
            isOpen
            handleEventOpen={() => handleToggleEventDetail(event, index)}
            isNextUpcoming={false}
            setIsEventSectionLoading={setIsEventSectionLoading}
            onEventDetailOverlayClose={() => inputRef.current?.focus()}
          />
        </motion.div>
      ) : (
        <motion.div
          key="row"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <SearchEventRow
            event={event}
            query={isSearching ? highlightQuery : ""}
            isActive={index === activeIndex}
            isPast={isSearchResultPast(event)}
            onSelect={() => handleToggleEventDetail(event, index)}
            rowRef={index === activeIndex ? activeRowRef : null}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SearchResultRow;
