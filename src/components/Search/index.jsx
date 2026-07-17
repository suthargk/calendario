import React, { useContext, useEffect, useMemo, useRef, useState } from "react";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../App";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import PrevChevron from "../../assets/icons/PrevChevron";
import SearchIcon from "../../assets/icons/SearchIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import { borderColor, subtleBgColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import CalendarEventCard from "../CalendarEvents/CalendarTabSection/CalendarEventCard";
import {
  dedupeSearchResults,
  SEARCH_OCCURRENCE_WINDOW_MONTHS,
} from "../../store/services";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import SearchEventRow from "./SearchEventRow";
import SearchEventRowSkeleton from "./SearchEventRowSkeleton";
import {
  clearRecentSearches,
  fetchMoreEventOccurrences,
  getEventStart,
  getRecentSearches,
  getSearchSuggestions,
  getSmartFilter,
  getUpcomingEvents,
  mergeEventLists,
  removeRecentSearch,
  saveRecentSearch,
  searchEvents,
  searchProviderEvents,
  sortSearchResults,
} from "./searchUtils";

const REMOTE_SEARCH_DEBOUNCE_MS = 500;
const SKELETON_ROW_COUNT = 5;

// Discoverability shortcuts for the smart search terms in searchUtils.js
// (getSmartFilter): the query set here is the canonical English phrase the
// filter matches on, independent of `labelKey`'s translated display text, so
// the chip works the same in every language regardless of the UI locale.
const QUICK_FILTERS = [
  { labelKey: "today", query: "today" },
  { labelKey: "tomorrow", query: "tomorrow" },
  { labelKey: "thisWeek", query: "this week" },
  { labelKey: "nextWeek", query: "next week" },
  { labelKey: "meetings", query: "meeting" },
  { labelKey: "attachments", query: "attachments" },
];

// border/bg/text below reuse color.js's per-color maps (already fully
// spelled out there, so Tailwind's scanner picks them up regardless of
// which color is chosen at runtime). There's no existing hover/focus-variant
// export to reuse for the last bit, and concatenating a "hover:"/"focus:"
// prefix onto a map value at runtime wouldn't work — Tailwind only emits CSS
// for class names it finds spelled out literally in scanned source, and a
// template-built string like `hover:${bgColor[accentColor].light}` never
// appears as such anywhere. So those two stay as complete literal strings
// here, one full string per accent color option (matching AccentColor.jsx's
// choices).
const QUICK_FILTER_ACCENT_INTERACTIVE = {
  blue: "hover:bg-blue-100/60 dark:hover:bg-blue-500/20 focus:outline-blue-500 dark:focus:outline-blue-300",
  rose: "hover:bg-rose-100/60 dark:hover:bg-rose-500/20 focus:outline-rose-500 dark:focus:outline-rose-300",
  green: "hover:bg-green-100/60 dark:hover:bg-green-500/20 focus:outline-green-500 dark:focus:outline-green-300",
  teal: "hover:bg-teal-100/60 dark:hover:bg-teal-500/20 focus:outline-teal-500 dark:focus:outline-teal-300",
  yellow: "hover:bg-yellow-100/60 dark:hover:bg-yellow-500/20 focus:outline-yellow-500 dark:focus:outline-yellow-300",
  violet: "hover:bg-violet-100/60 dark:hover:bg-violet-500/20 focus:outline-violet-500 dark:focus:outline-violet-300",
  orange: "hover:bg-orange-100/60 dark:hover:bg-orange-500/20 focus:outline-orange-500 dark:focus:outline-orange-300",
};

// An expanded occurrence points back to its series via `recurringEventId`.
// A series MASTER (returned unexpanded when no occurrence fell inside the
// search window — e.g. an annual event whose next date is more than the
// initial 6 months out) has no `recurringEventId` of its own, only a
// `recurrence` (RRULE) array — so it's keyed by its own id instead, which is
// exactly the value any of its occurrences' `recurringEventId` would carry.
// That keeps a lone master groupable/expandable the same way a series with
// already-known occurrences is, instead of rendering as a plain one-off row
// dated to its (possibly years-old) first occurrence.
const seriesKeyOf = (event) => {
  const seriesId = event.recurringEventId || (event.recurrence ? event.id : null);
  return seriesId ? `${seriesId}-${event.calendarId || "primary"}` : null;
};

const eventKeyOf = (event) => `${event.id}-${event.calendarId || "primary"}`;

const SectionTitle = ({ children, action }) => (
  <div className="flex items-center justify-between px-2.5">
    <h3 className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-slate-400">
      {children}
    </h3>
    {action}
  </div>
);

const SearchPage = ({
  onClose,
  confirmedEventList,
  currentMonth,
  currentYear,
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { t, language } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
  const [activeIndex, setActiveIndex] = useState(0);
  const [remoteResults, setRemoteResults] = useState([]);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  // Number of occurrence windows loaded for the current query; the base
  // search covers the first one, "show more months" appends the next.
  const [loadedWindowCount, setLoadedWindowCount] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // True right after "show next 6 months" comes back with nothing new for
  // that window — tells the user the click did something instead of the
  // list silently failing to grow.
  const [showNoMoreMonthsMessage, setShowNoMoreMonthsMessage] = useState(false);
  // When set ({ key, summary }), the results pane shows one recurring
  // series' occurrences grouped by month instead of the top-level list.
  const [openSeries, setOpenSeries] = useState(null);
  // Key (see eventKeyOf) of the single result row currently expanded inline
  // into its full detail card, or null if none is. Only one at a time,
  // mirroring the accordion default in the main day list.
  const [openEventKey, setOpenEventKey] = useState(null);
  const inputRef = useRef(null);
  const activeRowRef = useRef(null);
  const latestQueryRef = useRef("");
  // The just-expanded card (see openEventKey, below) — focused once it
  // mounts so Tab continues from inside it instead of from wherever the
  // clicked row used to be before it unmounted.
  const expandedCardRef = useRef(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  // The store only covers the displayed month, so the query is also pushed
  // down to the provider search APIs (debounced) to cover the whole
  // calendar. Local matches from the store render instantly; provider
  // matches merge in when they arrive.
  useEffect(() => {
    latestQueryRef.current = trimmedQuery;
    setLoadedWindowCount(1);
    setOpenSeries(null);
    setOpenEventKey(null);
    setShowNoMoreMonthsMessage(false);

    if (!trimmedQuery) {
      setRemoteResults([]);
      setIsRemoteLoading(false);
      return;
    }

    let cancelled = false;
    setRemoteResults([]);
    setIsRemoteLoading(true);

    const timer = setTimeout(() => {
      searchProviderEvents(trimmedQuery)
        .then((items) => {
          if (!cancelled) setRemoteResults(items);
        })
        .catch((error) => {
          console.log("Unable to search provider events:", error);
        })
        .finally(() => {
          if (!cancelled) setIsRemoteLoading(false);
        });
    }, REMOTE_SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  // Loads the next 6-month occurrence window for the current query and
  // appends it to the existing results. Only the occurrence-expanding
  // requests fire — the unbounded masters half is already loaded.
  const handleShowMoreMonths = async () => {
    if (isLoadingMore || !trimmedQuery) return;

    const queryAtCall = trimmedQuery;
    const fromMonths = SEARCH_OCCURRENCE_WINDOW_MONTHS * loadedWindowCount;
    const timeMin = dayjs().add(fromMonths, "month").startOf("day").utc().format();
    const timeMax = dayjs()
      .add(fromMonths + SEARCH_OCCURRENCE_WINDOW_MONTHS, "month")
      .endOf("day")
      .utc()
      .format();

    setIsLoadingMore(true);
    setShowNoMoreMonthsMessage(false);
    try {
      const items = await fetchMoreEventOccurrences(queryAtCall, {
        timeMin,
        timeMax,
      });

      // The query may have changed while the request was in flight —
      // appending then would mix results of two different searches.
      if (latestQueryRef.current === queryAtCall) {
        setRemoteResults((prev) => [...prev, ...items]);
        setLoadedWindowCount((count) => count + 1);
        if (items.length === 0) setShowNoMoreMonthsMessage(true);
      }
    } catch (error) {
      console.log("Unable to load more months:", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Every matching occurrence inside the loaded window(s), chronologically.
  // dedupeSearchResults runs again over the merged list because loading more
  // months can bring the first concrete occurrences for a series that was so
  // far only its master row.
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];

    const localMatches = searchEvents(confirmedEventList, trimmedQuery);
    // A plain-text query's remote results already went through the
    // provider's own server-side match. A smart filter's remote fetch is an
    // unfiltered date/candidate set instead (see searchProviderEvents), so
    // it still needs the same client-side filter applied here.
    const remoteMatches = getSmartFilter(trimmedQuery.toLowerCase())
      ? searchEvents(remoteResults, trimmedQuery)
      : remoteResults;

    return sortSearchResults(
      dedupeSearchResults(mergeEventLists(localMatches, remoteMatches))
    );
  }, [confirmedEventList, remoteResults, trimmedQuery]);

  // Top level of the results: recurring series collapse into one clickable
  // entry (drilling into its per-month occurrence list), one-off events stay
  // as plain rows. Each series is represented by its first occurrence on or
  // after the start of today — or its latest past one if the series is over
  // — relying on searchResults' chronological order. The boundary is the
  // start of today (not the current instant) so a series whose occurrence
  // today already started still reads as Today, matching how one-off events
  // from earlier today are grouped.
  const topLevelResults = useMemo(() => {
    const startOfToday = dayjs().startOf("day").valueOf();
    const entriesBySeries = new Map();
    const entries = [];

    searchResults.forEach((event) => {
      const seriesKey = seriesKeyOf(event);
      if (!seriesKey) {
        entries.push({ kind: "single", event });
        return;
      }

      let entry = entriesBySeries.get(seriesKey);
      if (!entry) {
        entry = { kind: "series", seriesKey, event, count: 0, hasUpcoming: false };
        entriesBySeries.set(seriesKey, entry);
        entries.push(entry);
      }

      entry.count += 1;
      // Past occurrences keep overwriting (so the latest past one wins)
      // until the first occurrence from today onward locks the
      // representative in.
      if (!entry.hasUpcoming) {
        entry.event = event;
        entry.hasUpcoming =
          dayjs(getEventStart(event)).valueOf() >= startOfToday;
      }
    });

    return entries.sort(
      (a, b) =>
        dayjs(getEventStart(a.event)).valueOf() -
        dayjs(getEventStart(b.event)).valueOf()
    );
  }, [searchResults]);

  // Date sections for the top-level list: Today, Tomorrow, then one section
  // per month (same shape as the opened-series view). `labelKey` marks the
  // translatable sections so they re-label on language change without being
  // a memo dependency; the `index` carried per item stays aligned with the
  // flat topLevelResults order that arrow-key navigation runs over. The same
  // month can legitimately reappear (e.g. earlier-this-month results before
  // the Today section), so React keys carry the group's position too.
  const groupedTopLevelResults = useMemo(() => {
    const today = dayjs();
    const tomorrow = today.add(1, "day");
    const thisYear = today.year();
    const groups = [];
    let currentGroup = null;

    topLevelResults.forEach((item, index) => {
      const start = dayjs(getEventStart(item.event));
      let groupKey;
      let labelKey = null;
      let label = null;

      if (start.isSame(today, "day")) {
        groupKey = "today";
        labelKey = "today";
      } else if (start.isSame(tomorrow, "day")) {
        groupKey = "tomorrow";
        labelKey = "tomorrow";
      } else {
        groupKey = start.format("YYYY-MM");
        label = new Intl.DateTimeFormat(language, {
          month: "long",
          ...(start.year() !== thisYear ? { year: "numeric" } : {}),
        }).format(start.toDate());
      }

      if (!currentGroup || currentGroup.groupKey !== groupKey) {
        currentGroup = {
          groupKey,
          key: `${groupKey}-${groups.length}`,
          labelKey,
          label,
          items: [],
        };
        groups.push(currentGroup);
      }

      currentGroup.items.push({ item, index });
    });

    return groups;
  }, [topLevelResults, language]);

  const seriesOccurrences = useMemo(() => {
    if (!openSeries) return [];
    // Exclude the raw master itself: its `start`/`end` is the series' first
    // occurrence ever, not a real upcoming date, so it's not a row worth
    // rendering — only concrete expanded occurrences (which never carry a
    // `recurrence` array) belong in this list. If the search window(s)
    // loaded so far don't contain one yet, the list below the header just
    // stays empty until "Show next 6 months" finds one.
    return searchResults.filter(
      (event) => seriesKeyOf(event) === openSeries.key && !event.recurrence
    );
  }, [searchResults, openSeries]);

  // Month sections for the opened series. The `index` carried per event
  // matches the flat seriesOccurrences order, which arrow-key navigation
  // runs over while the series view is open.
  const groupedSeriesOccurrences = useMemo(() => {
    const thisYear = dayjs().year();
    const groups = [];
    let currentGroup = null;

    seriesOccurrences.forEach((event, index) => {
      const start = dayjs(getEventStart(event));
      const groupKey = start.format("YYYY-MM");

      if (!currentGroup || currentGroup.key !== groupKey) {
        currentGroup = {
          key: groupKey,
          label: new Intl.DateTimeFormat(language, {
            month: "long",
            ...(start.year() !== thisYear ? { year: "numeric" } : {}),
          }).format(start.toDate()),
          items: [],
        };
        groups.push(currentGroup);
      }

      currentGroup.items.push({ event, index });
    });

    return groups;
  }, [seriesOccurrences, language]);

  const upcomingEvents = useMemo(
    () => getUpcomingEvents(confirmedEventList),
    [confirmedEventList]
  );

  const suggestions = useMemo(
    () => getSearchSuggestions(confirmedEventList),
    [confirmedEventList]
  );

  // Arrow-key navigation runs over whichever list is on screen: the opened
  // series' occurrences, the collapsed top-level results, or the upcoming
  // section when not searching.
  const navigableItems = useMemo(() => {
    if (!isSearching) {
      return upcomingEvents.map((event) => ({ kind: "single", event }));
    }
    if (openSeries) {
      return seriesOccurrences.map((event) => ({ kind: "single", event }));
    }
    return topLevelResults;
  }, [isSearching, openSeries, seriesOccurrences, topLevelResults, upcomingEvents]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Window-level so it works even when focus has moved off the wrapper
  // (e.g. after removing a recent search). Escape backs out one level at a
  // time, same as the Back button: an opened series first, then a cleared
  // query back to the browse page, and only then does it close the page.
  useEffect(() => {
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      if (openEventKey) {
        setOpenEventKey(null);
        inputRef.current?.focus();
      } else if (openSeries) {
        setOpenSeries(null);
        inputRef.current?.focus();
      } else if (isSearching) {
        setQuery("");
        inputRef.current?.focus();
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onEscape);

    return () => {
      window.removeEventListener("keydown", onEscape);
    };
  }, [isSearching, onClose, openEventKey, openSeries]);

  useEffect(() => {
    setActiveIndex(0);
    setOpenEventKey(null);
  }, [trimmedQuery, openSeries]);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  // navigableItems can shrink for reasons other than a query/series change
  // (e.g. the debounced remote search merging in and dedupeSearchResults
  // collapsing a few rows) — without this, activeIndex could keep pointing
  // past the new end of the list, and handleActivateItem below would throw
  // trying to read .kind off the resulting undefined item.
  useEffect(() => {
    setActiveIndex((prev) =>
      navigableItems.length
        ? Math.min(prev, navigableItems.length - 1)
        : 0
    );
  }, [navigableItems.length]);

  // Setting the query from a browse-page button (quick filter, recent
  // search, suggestion) unmounts that button along with the rest of the
  // browse page, which drops focus to the document body. handleKeyDown
  // only acts while the input itself is focused (see its own comment), so
  // without refocusing it here, arrow/Enter navigation would silently stop
  // working after using any of these buttons.
  const applyQuickQuery = (value) => {
    setQuery(value);
    inputRef.current?.focus();
  };

  // "Go to date" action inside an expanded result: leaves search and lands
  // on the event's day in the main calendar, same as the old default click
  // behavior used to.
  const handleSelectEvent = (event) => {
    if (trimmedQuery) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    }

    const target = dayjs(getEventStart(event));
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

    // The store only holds the currently displayed month, so jumping to
    // another month needs a refetch (same flow as the Today button).
    if (target.month() !== currentMonth || target.year() !== currentYear) {
      fetchEventsAPI(target.year(), target.month(), setIsEventSectionLoading);
      fetchHolidayAPI(
        target.year(),
        target.month(),
        setIsHolidaySectionLoading
      );
    }

    // Passing the event's id lets the main screen auto-expand this exact
    // occurrence's card once its day's events are loaded, instead of just
    // landing on the right date.
    onClose(event.id);
  };

  // Row activation: series entries drill into their occurrence list, plain
  // events expand inline into their full detail card (accordion — opening
  // one closes any other). `index` is this event's position in whichever
  // list is currently navigable (topLevelResults / seriesOccurrences /
  // upcomingEvents) — passing it syncs arrow-key navigation to start from
  // whatever was just clicked, instead of from wherever activeIndex was
  // last left (e.g. the top, if the user hadn't touched the arrow keys
  // yet).
  const handleToggleEventDetail = (event, index) => {
    const key = eventKeyOf(event);
    const isOpening = openEventKey !== key;

    if (isOpening && trimmedQuery) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    }
    setOpenEventKey(isOpening ? key : null);
    if (typeof index === "number") {
      setActiveIndex(index);
    }
  };

  const handleActivateItem = (item, index) => {
    // Belt-and-suspenders alongside the navigableItems.length clamp above —
    // activeIndex could theoretically still be mid-update the instant this
    // fires (e.g. Enter pressed the same tick the list shrinks).
    if (!item) return;

    if (item.kind === "series") {
      if (trimmedQuery) {
        setRecentSearches(saveRecentSearch(trimmedQuery));
      }
      setOpenSeries({ key: item.seriesKey, summary: item.event.summary });
      // The clicked row is about to unmount (top-level swaps for the series
      // view); without refocusing the input, focus falls back to
      // document.body and handleKeyDown's input-only check means arrow-key
      // navigation silently stops working from then on.
      inputRef.current?.focus();
      return;
    }

    handleToggleEventDetail(item.event, index);
  };

  // List navigation only engages while the search input itself has focus
  // (the intended "type, then arrow through results" flow) — this handler
  // sits on the page's outermost wrapper, so without this check it would
  // also catch Enter/Up/Down bubbling up from *any* other focused button
  // on the page (a quick filter chip, "Clear all", a Back button, a result
  // row reached via Tab instead of arrow keys, ...). Since it calls
  // preventDefault() on Enter, that would silently swallow the browser's
  // native "activate the focused button" behavior and fire whatever
  // navigableItems[activeIndex] happens to be instead — e.g. tabbing to
  // "Clear all" and pressing Enter would expand an unrelated event instead
  // of clearing recent searches. Elements reached via Tab handle their own
  // Enter/Space natively once this gets out of their way.
  const handleKeyDown = (e) => {
    if (e.target !== inputRef.current) return;
    if (!navigableItems.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % navigableItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + navigableItems.length) % navigableItems.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Already at this index — handleToggleEventDetail's setActiveIndex
      // call below is a same-value no-op here, only doing real work for
      // mouse clicks.
      handleActivateItem(navigableItems[activeIndex], activeIndex);
    }
  };

  // Left/Right for a horizontally-wrapping chip row (quick filters,
  // suggestions): moves native focus to the previous/next chip, wrapping
  // at either end. Only acts while focus is already on one of the row's
  // own buttons, so it doesn't interfere with Up/Down list navigation
  // (handleKeyDown, above) bubbling up from anywhere else on the page.
  const handleChipRowKeyDown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;

    const chips = Array.from(e.currentTarget.querySelectorAll("button"));
    const currentIndex = chips.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    e.preventDefault();
    e.stopPropagation();
    const nextIndex =
      (currentIndex + (e.key === "ArrowRight" ? 1 : -1) + chips.length) %
      chips.length;
    chips[nextIndex].focus();
  };

  // Renders a plain (non-series) result: its normal row, or — while it's the
  // expanded one — the same full detail card the main day list uses in
  // place of the row, with a small link back to the old behavior (jumping
  // to the event's date on the calendar).
  const renderEventRow = (event, index) => {
    const key = eventKeyOf(event);
    const isExpanded = key === openEventKey;

    return (
      <AnimatePresence
        key={key}
        mode="wait"
        initial={false}
        // With mode="wait", the detail card doesn't actually mount until
        // the clicked row's exit animation finishes (~150ms after the
        // click) — an effect keyed on openEventKey fires immediately on
        // click instead, well before that node exists, so it can never
        // find anything to focus. onExitComplete is framer-motion's own
        // signal for "the outgoing child is gone, the incoming one is
        // about to render" — the rAF gives React one extra tick to finish
        // mounting it before we grab focus. expandedCardRef.current is
        // null whenever there's nothing to focus (e.g. this fired because
        // a card just collapsed back to its row), so the call is a no-op
        // then.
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
            className="space-y-1.5 rounded-xl focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
          >
            <button
              type="button"
              onClick={() => handleSelectEvent(event)}
              className="w-full flex items-center justify-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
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
              query={isSearching ? trimmedQuery : ""}
              isActive={index === activeIndex}
              onSelect={() => handleToggleEventDetail(event, index)}
              rowRef={index === activeIndex ? activeRowRef : null}
            />
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  return (
    <div className="w-full h-full flex flex-col" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <label htmlFor="search-events-input" className="relative flex-1">
          <SearchIcon className="text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            id="search-events-input"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ borderWidth: 1, paddingBottom: "5px", paddingTop: "5px" }}
            className="pl-9 pr-8 py-1.5 border-gray-200 dark:border-slate-700 rounded-xl w-full text-gray-600 placeholder:text-gray-400 dark:placeholder:text-slate-400 dark:text-slate-200 placeholder:font-light placeholder:text-sm focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400 dark:bg-slate-800 transition-shadow duration-150"
            placeholder={t("searchEventsPlaceholder")}
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
            {isRemoteLoading ? (
              <SpinnerIcon className="w-4 h-4 animate-spin text-gray-400 dark:text-slate-400" />
            ) : query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label={t("clearSearch")}
                className="p-0.5 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded-full focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
              >
                <CloseSolidIcon className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </label>
        <button
          onClick={onClose}
          className="p-[3px] text-gray-400 dark:text-slate-400 border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
        >
          <CloseSolidIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto mt-3 space-y-4">
        <AnimatePresence mode="wait" initial={false}>
        {isSearching ? (
          <motion.div
            key="searching"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            {/* Clears the query to return to the browse page (recent
                searches, quick filters, suggestions, upcoming events) without
                closing the whole search overlay. The opened-series view has
                its own back button (to the top-level results), so this one
                only shows above it. Sticky (with a solid bg to cover
                whatever scrolls underneath) so it stays reachable once an
                expanded event's detail card pushes the list past one
                screen. */}
            {!openSeries && (
              <div className="sticky top-0 z-10 bg-white dark:bg-slate-900">
                <button
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="shrink-0 flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
                >
                  <PrevChevron width={9} height={9} />
                  {t("back")}
                </button>
              </div>
            )}

            {/* Local matches render instantly; this banner tells the user the
                provider APIs are still being queried for matches beyond the
                current month, so the list may still grow. */}
            {isRemoteLoading && searchResults.length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 text-xs text-gray-400 dark:text-slate-400">
                <SpinnerIcon className="w-3 h-3 animate-spin shrink-0" />
                {t("searchingFullCalendar")}
              </div>
            )}
            {searchResults.length ? (
              <AnimatePresence mode="wait" initial={false}>
              {openSeries ? (
                <motion.div
                  key="series"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  {/* Sticky for the same reason as the top-level back
                      button: an expanded occurrence's detail card can push
                      this well past one screen. */}
                  <div className="sticky top-0 z-10 flex items-center gap-2 bg-white dark:bg-slate-900">
                    <button
                      onClick={() => {
                        setOpenSeries(null);
                        inputRef.current?.focus();
                      }}
                      className="shrink-0 flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
                    >
                      <PrevChevron width={9} height={9} />
                      {t("back")}
                    </button>
                    <span
                      title={openSeries.summary}
                      className="text-sm text-gray-700 dark:text-slate-50 whitespace-nowrap overflow-hidden text-ellipsis"
                    >
                      {openSeries.summary || t("noTitle")}
                    </span>
                  </div>

                  {groupedSeriesOccurrences.map((group) => (
                    <div key={group.key} className="space-y-1">
                      <SectionTitle>{group.label}</SectionTitle>
                      <div className="space-y-0.5">
                        {group.items.map(({ event, index }) =>
                          renderEventRow(event, index)
                        )}
                      </div>
                    </div>
                  ))}

                  {/* No occurrence has turned up in any window loaded so far
                      (e.g. an annual event whose next date is further out
                      than the initial 6 months) — nudge toward the button
                      below instead of leaving the list looking just blank. */}
                  {groupedSeriesOccurrences.length === 0 && !isLoadingMore && (
                    <p className="text-center text-xs text-gray-400 dark:text-slate-400">
                      {t("noOccurrencesInRange")}
                    </p>
                  )}

                  <button
                    onClick={handleShowMoreMonths}
                    disabled={isLoadingMore}
                    className="w-full flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 disabled:opacity-60 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
                  >
                    {isLoadingMore && (
                      <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />
                    )}
                    {isLoadingMore ? t("loadingMore") : t("showNextMonths")}
                  </button>
                  {groupedSeriesOccurrences.length > 0 && showNoMoreMonthsMessage && (
                    <p className="text-center text-xs text-gray-400 dark:text-slate-400">
                      {t("noMoreEventsFound")}
                    </p>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="top-level"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  {groupedTopLevelResults.map((group) => (
                    <div key={group.key} className="space-y-1">
                      <SectionTitle>
                        {group.labelKey ? t(group.labelKey) : group.label}
                      </SectionTitle>
                      <div className="space-y-0.5">
                        {group.items.map(({ item, index }) =>
                          item.kind === "series" ? (
                            <SearchEventRow
                              key={item.seriesKey}
                              event={item.event}
                              query={trimmedQuery}
                              isActive={index === activeIndex}
                              seriesCount={item.count}
                              onSelect={() => handleActivateItem(item)}
                              rowRef={index === activeIndex ? activeRowRef : null}
                            />
                          ) : (
                            renderEventRow(item.event, index)
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
              </AnimatePresence>
            ) : isRemoteLoading ? (
              <div className="space-y-0.5">
                {Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
                  <SearchEventRowSkeleton key={index} />
                ))}
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="text-center px-4 pt-8 space-y-2"
              >
                <SearchIcon
                  width={28}
                  height={28}
                  className="mx-auto text-gray-300 dark:text-slate-600"
                />
                <div className="space-y-1">
                  <p className="text-sm text-gray-600 dark:text-slate-200">
                    {t("noResultsFound")}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-slate-400">
                    {t("noResultsDescription")}
                  </p>
                </div>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="browse"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <SectionTitle>{t("quickFilters")}</SectionTitle>
              <div
                className="flex flex-wrap gap-1.5 px-2.5"
                onKeyDown={handleChipRowKeyDown}
              >
                {QUICK_FILTERS.map(({ labelKey, query: filterQuery }) => (
                  <button
                    key={labelKey}
                    onClick={() => applyQuickQuery(filterQuery)}
                    className={`max-w-full text-xs px-2.5 py-1 rounded-full border whitespace-nowrap overflow-hidden text-ellipsis focus:outline-2 ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${QUICK_FILTER_ACCENT_INTERACTIVE[accentColor]}`}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>
            </div>

            {recentSearches.length > 0 && (
              <div className="space-y-1">
                <SectionTitle
                  action={
                    <button
                      onClick={() =>
                        setRecentSearches(clearRecentSearches())
                      }
                      className="text-xs text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400 rounded"
                    >
                      {t("clearAll")}
                    </button>
                  }
                >
                  {t("recentSearches")}
                </SectionTitle>
                <div>
                  {recentSearches.map((recentQuery) => (
                    <div
                      key={recentQuery}
                      className="flex items-center rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800"
                    >
                      <button
                        onClick={() => applyQuickQuery(recentQuery)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400 rounded-lg"
                      >
                        <TimeClockOutlinedIcon
                          width={14}
                          height={14}
                          className="shrink-0 text-gray-400 dark:text-slate-400"
                        />
                        <span className="text-sm text-gray-600 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis">
                          {recentQuery}
                        </span>
                      </button>
                      <button
                        onClick={() =>
                          setRecentSearches(removeRecentSearch(recentQuery))
                        }
                        className="shrink-0 px-2 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400 rounded"
                        aria-label={`${t("cancel")} ${recentQuery}`}
                      >
                        <CloseSolidIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {suggestions.length > 0 && (
              <div className="space-y-1.5">
                <SectionTitle>{t("suggestions")}</SectionTitle>
                <div
                  className="flex flex-wrap gap-1.5 px-2.5"
                  onKeyDown={handleChipRowKeyDown}
                >
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => applyQuickQuery(suggestion)}
                      className="max-w-full text-xs px-2.5 py-1 rounded-full border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 whitespace-nowrap overflow-hidden text-ellipsis focus:outline-2 focus:outline-blue-500 dark:focus:outline-blue-400"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <SectionTitle>{t("upcomingEvents")}</SectionTitle>
              {upcomingEvents.length ? (
                <div className="space-y-0.5">
                  {upcomingEvents.map(renderEventRow)}
                </div>
              ) : (
                <p className="text-xs text-gray-400 dark:text-slate-400 px-2.5 py-1">
                  {t("noUpcomingEvents")}
                </p>
              )}
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {navigableItems.length > 0 && (
        <div className="flex items-center justify-end gap-3 pt-2 mt-1 border-t border-gray-100 dark:border-slate-700 text-[11px] text-gray-400 dark:text-slate-500">
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
              ↑↓
            </kbd>
            {t("kbdNavigate")}
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
              ↵
            </kbd>
            {t("kbdSelect")}
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
              esc
            </kbd>
            {t("kbdClose")}
          </span>
        </div>
      )}
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    confirmedEventList: state.events.confirmedEventList,
    currentMonth: state.calendar.month,
    currentYear: state.calendar.year,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapDispatchToProps)(SearchPage);
