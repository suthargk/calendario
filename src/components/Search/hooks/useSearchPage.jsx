import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { AccentColorContext } from "../../../App";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { getRecentSearches, parseSearchQuery } from "../searchUtils";
import useCalendarFilterSources from "./useCalendarFilterSources";
import useKeyboardNav from "./useKeyboardNav";
import usePageDismissEffects from "./usePageDismissEffects";
import useRemoteSearch from "./useRemoteSearch";
import useResultGrouping from "./useResultGrouping";
import useSearchFilters, { joinSearchQuery, splitSearchQuery } from "./useSearchFilters";
import useSearchPageActions from "./useSearchPageActions";
import useSearchResults from "./useSearchResults";
import useUndoHistory from "./useUndoHistory";

// Wires up every piece of SearchPage's state/behavior (query editing, undo,
// autocomplete, remote search, result grouping, keyboard navigation, page
// dismiss effects, page-level actions) and returns one flat props object
// every render sub-component pulls what it needs from — see index.jsx for
// how it's consumed.
export default function useSearchPage(props) {
  const {
    onClose,
    onOpenSettings,
    restoreState,
    initialQuery,
    confirmedEventList,
    currentMonth,
    currentYear,
    dispatch,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  } = props;
  const { t, language } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  // Shared focus-ring classes for every focusable element on this page.
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  // The search box holds plain text only; filters (from the Filters panel
  // and the date tabs) are kept apart as their own "field:value" string, and
  // the search runs on both together. An opening query (e.g. a recent search
  // picked from the main screen) can carry both, so it's split up front.
  const [initialSearch] = useState(() => splitSearchQuery(initialQuery));
  const [query, setQuery] = useState(initialSearch.text);
  const [filterQuery, setFilterQuery] = useState(initialSearch.filters);
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
  const [openSeries, setOpenSeries] = useState(null);
  // A search restored on the way back from Settings reopens its filter
  // sheet on the tab it left from — that first time only.
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(
    () => Boolean(restoreState?.filterTab),
  );
  const [initialFilterTab, setInitialFilterTab] = useState(
    () => restoreState?.filterTab || null,
  );
  useEffect(() => {
    if (!isFilterPanelOpen) setInitialFilterTab(null);
  }, [isFilterPanelOpen]);
  const [openEventKey, setOpenEventKey] = useState(null);
  const inputRef = useRef(null);
  const activeRowRef = useRef(null);
  const filterPanelRef = useRef(null);
  const filterButtonRef = useRef(null);
  const searchBoxRef = useRef(null);
  const expandedCardRef = useRef(null);

  // Just the typed words — what result titles get highlighted with.
  const trimmedText = query.trim();
  // Filters and text together: what actually gets searched, saved as a
  // recent search, and snapshotted for undo.
  const trimmedQuery = joinSearchQuery(filterQuery, trimmedText);
  const isSearching = trimmedQuery.length > 0;

  // Puts back a full query (a recent search, an undo snapshot), splitting it
  // into the filters and the box's text.
  const setFullQuery = (raw) => {
    const { filters, text } = splitSearchQuery(raw);
    setFilterQuery(filters);
    setQuery(text);
  };

  const calendarFilter = useCalendarFilterSources(props);
  const undo = useUndoHistory(trimmedQuery, setFullQuery, inputRef);
  const filters = useSearchFilters({
    filterQuery,
    setFilterQuery,
    selectedCalendarKeys: calendarFilter.selectedCalendarKeys,
    trimmedQuery,
    pushUndoSnapshot: undo.pushUndoSnapshot,
  });
  // Every operator in the full search — normally just the filters, but a
  // hand-typed "when:today" still parses — so the results can tell a plain
  // text search from one that needs filtering locally.
  const queryChips = useMemo(
    () => parseSearchQuery(trimmedQuery).chips,
    [trimmedQuery],
  );

  // The filter sheet's "Connect another calendar": Settings, with enough
  // of this search to come back to it as it is (see components/index.jsx).
  const openSettingsFromFilters = onOpenSettings
    ? () =>
        onOpenSettings("Integrations", {
          query: trimmedQuery,
          selectedCalendarKeys: calendarFilter.selectedCalendarKeys,
          filterTab: "calendars",
        })
    : undefined;

  // Back to the browse page: empties the box and drops every filter.
  const clearSearch = () => {
    undo.pushUndoSnapshot(trimmedQuery);
    setQuery("");
    setFilterQuery("");
    inputRef.current?.focus();
  };

  const remoteSearch = useRemoteSearch({
    ...props,
    trimmedQuery,
    onQueryChangeReset: () => {
      setOpenSeries(null);
      setOpenEventKey(null);
    },
  });
  const results = useSearchResults({
    confirmedEventList,
    remoteResults: remoteSearch.remoteResults,
    trimmedQuery,
    queryChips,
    selectedCalendarKeys: calendarFilter.selectedCalendarKeys,
  });
  const grouping = useResultGrouping({
    ...results,
    openSeries,
    language,
    isSearching,
    isFilterPanelOpen,
  });
  const nav = useKeyboardNav({
    navigableItems: grouping.navigableItems,
    openEventKey,
    setOpenEventKey,
    setOpenSeries,
    trimmedQuery,
    openSeries,
    setRecentSearches,
    inputRef,
    activeRowRef,
  });
  usePageDismissEffects({
    isFilterPanelOpen,
    setIsFilterPanelOpen,
    openEventKey,
    setOpenEventKey,
    openSeries,
    setOpenSeries,
    isSearching,
    trimmedQuery,
    clearSearch,
    onClose,
    inputRef,
    filterPanelRef,
    searchBoxRef,
  });
  const actions = useSearchPageActions({
    trimmedQuery,
    trimmedText,
    setFullQuery,
    setRecentSearches,
    dispatch,
    currentMonth,
    currentYear,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
    onClose,
    inputRef,
    openEventKey,
    expandedCardRef,
    activeRowRef,
    activeIndex: nav.activeIndex,
    isSearching,
    focusRingClass,
    handleToggleEventDetail: nav.handleToggleEventDetail,
    t,
  });

  return {
    ...props,
    ...remoteSearch,
    ...results,
    ...grouping,
    ...nav,
    ...actions,
    ...filters,
    t,
    language,
    accentColor,
    focusRingClass,
    query,
    setQuery,
    filterQuery,
    trimmedText,
    trimmedQuery,
    isSearching,
    clearSearch,
    isFilterPanelOpen,
    setIsFilterPanelOpen,
    initialFilterTab,
    openSettingsFromFilters,
    openSeries,
    setOpenSeries,
    recentSearches,
    setRecentSearches,
    inputRef,
    activeRowRef,
    expandedCardRef,
    filterPanelRef,
    filterButtonRef,
    searchBoxRef,
    filterableSources: calendarFilter.filterableSources,
    selectedCalendarKeys: calendarFilter.selectedCalendarKeys,
    onToggleCalendarKey: calendarFilter.handleToggleCalendarKey,
    onOnlyCalendarKey: calendarFilter.handleOnlyCalendarKey,
    onClearCalendars: () => calendarFilter.setSelectedCalendarKeys(null),
    resultCount: results.topLevelResults.length,
    pushUndoSnapshot: undo.pushUndoSnapshot,
    undoStack: undo.undoStack,
    handleUndoClear: undo.handleUndoClear,
  };
}
