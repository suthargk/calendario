import { useContext, useRef, useState } from "react";

import { AccentColorContext } from "../../../App";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { getRecentSearches } from "../searchUtils";
import useCalendarFilterSources from "./useCalendarFilterSources";
import useChipTypos from "./useChipTypos";
import useFieldAutocomplete from "./useFieldAutocomplete";
import useKeyboardNav from "./useKeyboardNav";
import useNaturalLanguageConvert from "./useNaturalLanguageConvert";
import usePageDismissEffects from "./usePageDismissEffects";
import useQueryChips from "./useQueryChips";
import useRemoteSearch from "./useRemoteSearch";
import useResultGrouping from "./useResultGrouping";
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

  const [query, setQuery] = useState(initialQuery || "");
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
  const [openSeries, setOpenSeries] = useState(null);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [openEventKey, setOpenEventKey] = useState(null);
  const inputRef = useRef(null);
  const activeRowRef = useRef(null);
  const filterPanelRef = useRef(null);
  const filterButtonRef = useRef(null);
  const searchBoxRef = useRef(null);
  const expandedCardRef = useRef(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const isQueryTooLongForIcon = trimmedQuery.length > 20;

  const calendarFilter = useCalendarFilterSources(props);
  const undo = useUndoHistory(query, setQuery, inputRef);
  const queryChips = useQueryChips(
    query,
    setQuery,
    calendarFilter.selectedCalendarKeys,
    inputRef,
    undo.pushUndoSnapshot,
  );
  const autocomplete = useFieldAutocomplete({
    leftoverText: queryChips.leftoverText,
    commitLeftoverText: queryChips.commitLeftoverText,
    confirmedChips: queryChips.confirmedChips,
    handleRemoveQueryChip: queryChips.handleRemoveQueryChip,
    isFilterPanelOpen,
    inputRef,
  });
  const chipTypos = useChipTypos(
    queryChips.queryChips,
    autocomplete.isAutocompleteOpen,
    setQuery,
    inputRef,
  );
  useNaturalLanguageConvert({
    leftoverText: queryChips.leftoverText,
    isAutocompleteOpen: autocomplete.isAutocompleteOpen,
    query,
    pushUndoSnapshot: undo.pushUndoSnapshot,
    isRestoringUndoRef: undo.isRestoringUndoRef,
    commitLeftoverText: queryChips.commitLeftoverText,
  });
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
    queryChips: queryChips.queryChips,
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
    query,
    setQuery,
    pushUndoSnapshot: undo.pushUndoSnapshot,
    onClose,
    inputRef,
    filterPanelRef,
    searchBoxRef,
  });
  const actions = useSearchPageActions({
    trimmedQuery,
    setQuery,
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
    ...queryChips,
    ...autocomplete,
    ...chipTypos,
    ...remoteSearch,
    ...results,
    ...grouping,
    ...nav,
    ...actions,
    t,
    accentColor,
    focusRingClass,
    query,
    setQuery,
    trimmedQuery,
    isSearching,
    isQueryTooLongForIcon,
    isFilterPanelOpen,
    setIsFilterPanelOpen,
    openSeries,
    setOpenSeries,
    recentSearches,
    setRecentSearches,
    inputRef,
    activeRowRef,
    filterPanelRef,
    filterButtonRef,
    searchBoxRef,
    onQueryChange: queryChips.handleFilterPanelQueryChange,
    filterableSources: calendarFilter.filterableSources,
    selectedCalendarKeys: calendarFilter.selectedCalendarKeys,
    onToggleCalendarKey: calendarFilter.handleToggleCalendarKey,
    onClearCalendars: () => calendarFilter.setSelectedCalendarKeys(null),
    resultCount: results.topLevelResults.length,
    pushUndoSnapshot: undo.pushUndoSnapshot,
    onDismiss: chipTypos.setDismissedChipTypoRaw,
    undoStack: undo.undoStack,
    lastUndoReason: undo.lastUndoReason,
    handleUndoClear: undo.handleUndoClear,
  };
}
