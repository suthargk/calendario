import dayjs from "dayjs";

import { SET_CALENDAR_DATE } from "../../../store/actions";
import SearchResultRow from "../SearchResultRow";
import { getEventStart, isSearchResultPast, saveRecentSearch } from "../searchUtils";

// The two page-level actions that leave the search overlay's own state
// machinery (jumping to a date on the main calendar, or filling the query
// from a browse-page button) and the shared row renderer every results/
// browse list uses.
export default function useSearchPageActions({
  trimmedQuery,
  trimmedText,
  setFullQuery,
  setRecentSearches,
  dispatch,
  setIsEventSectionLoading,
  onClose,
  inputRef,
  openEventKey,
  expandedCardRef,
  activeRowRef,
  activeIndex,
  isSearching,
  focusRingClass,
  handleToggleEventDetail,
  t,
}) {
  // A recent search can carry filters as well as text, so it's split back
  // into both rather than dropped into the box as-is.
  const applyQuickQuery = (value) => {
    setFullQuery(value);
    inputRef.current?.focus();
  };

  // "Go to date" action inside an expanded result: leaves search and lands
  // on the event's day in the main calendar.
  const handleSelectEvent = (event) => {
    if (trimmedQuery) setRecentSearches(saveRecentSearch(trimmedQuery));
    const target = dayjs(getEventStart(event));
    dispatch({ type: SET_CALENDAR_DATE, payload: target });
    onClose(event.id);
  };

  const renderEventRow = (event, index) => (
    <SearchResultRow
      event={event}
      index={index}
      openEventKey={openEventKey}
      expandedCardRef={expandedCardRef}
      activeRowRef={activeRowRef}
      activeIndex={activeIndex}
      isSearching={isSearching}
      highlightQuery={trimmedText}
      focusRingClass={focusRingClass}
      handleSelectEvent={handleSelectEvent}
      handleToggleEventDetail={handleToggleEventDetail}
      setIsEventSectionLoading={setIsEventSectionLoading}
      inputRef={inputRef}
      isSearchResultPast={isSearchResultPast}
      t={t}
    />
  );

  return { applyQuickQuery, handleSelectEvent, renderEventRow, isSearchResultPast };
}
