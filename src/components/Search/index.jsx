import React, { useContext, useEffect, useMemo, useRef, useState } from "react";

import axios from "axios";
import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../App";
import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import AttendeeOutlineIcon from "../../assets/icons/AttendeeOutlineIcon";
import CalendarCheckIcon from "../../assets/icons/CalendarCheckIcon";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import CalendarSecondaryIcon from "../../assets/icons/CalendarSecondaryIcon";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import FilterIcon from "../../assets/icons/FilterIcon";
import GoogleMeetIcon from "../../assets/icons/GoogleMeetIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import PaperclipIcon from "../../assets/icons/PaperclipIcon";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import SearchIcon from "../../assets/icons/SearchIcon";
import SparkleIcon from "../../assets/icons/SparkleIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import SunIcon from "../../assets/icons/SunIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import {
  bgColor,
  borderColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../color";
import { useTranslation } from "../../i18n";
import { SET_CALENDAR_DATE } from "../../store/actions";
import BackButton from "../common/BackButton";
import CalendarEventCard from "../CalendarEvents/CalendarTabSection/CalendarEventCard";
import {
  dedupeSearchResults,
  SEARCH_OCCURRENCE_WINDOW_MONTHS,
} from "../../store/services";
import { fetchEventsAPI, fetchHolidayAPI } from "../../store/services/utils";
import FieldValueAutocomplete from "./FieldValueAutocomplete";
import FilterPanel from "./FilterPanel";
import HighlightedQueryText from "./HighlightedQueryText";
import { translateNaturalLanguageQuery } from "./naturalLanguageSearch";
import SearchEventRow from "./SearchEventRow";
import SearchEventRowSkeleton from "./SearchEventRowSkeleton";
import SearchProgressPanel from "./SearchProgressPanel";
import {
  buildSearchSources,
  clearRecentSearches,
  fetchMoreEventOccurrences,
  findSuggestableChipTypos,
  findTokenAtCaret,
  getConfirmedChips,
  getEventStart,
  getFieldValueSuggestions,
  getRecentSearches,
  getSearchSuggestions,
  getSmartFilter,
  getUnconfirmedQueryText,
  getUpcomingEvents,
  hasFixedVocabulary,
  isSearchResultPast,
  mergeEventLists,
  parseSearchQuery,
  removeQueryToken,
  removeRecentSearch,
  replaceQueryToken,
  saveRecentSearch,
  searchEvents,
  searchProviderEvents,
  searchSourceKey,
  sortSearchResults,
  tokenizeQueryForHighlight,
} from "./searchUtils";

const REMOTE_SEARCH_DEBOUNCE_MS = 500;
// Slightly longer than the remote-search debounce above so a natural-
// language phrase ("next week", "google meet") doesn't rewrite itself out
// from under the user while they're still mid-sentence — this fires once
// typing actually pauses, same idea as the field-value autocomplete
// dropdown waiting for a caret move rather than reacting to every keystroke.
const NL_CONVERT_DEBOUNCE_MS = 700;
const SKELETON_ROW_COUNT = 5;

// Discoverability shortcuts for the smart search terms in searchUtils.js
// (getSmartFilter): the query set here is the canonical English phrase the
// filter matches on, independent of `labelKey`'s translated display text, so
// the chip works the same in every language regardless of the UI locale.
// Only "today" carries the full accent treatment (border/bg/text) — it's the
// default/most-used filter. The rest are neutral bordered buttons, each with
// its own fixed icon color for quick visual scanning instead of borrowing the
// user's accent color.
const QUICK_FILTERS = [
  {
    labelKey: "today",
    query: "today",
    Icon: CalendarCheckIcon,
    isPrimary: true,
  },
  {
    labelKey: "tomorrow",
    query: "tomorrow",
    Icon: SunIcon,
    iconColorClass: "text-amber-500 dark:text-amber-400",
  },
  {
    labelKey: "thisWeek",
    query: "this week",
    Icon: CalendarSecondaryIcon,
    iconColorClass: "text-violet-500 dark:text-violet-400",
  },
  {
    labelKey: "nextWeek",
    query: "next week",
    Icon: CalendarIcon,
    iconColorClass: "text-emerald-500 dark:text-emerald-400",
  },
  {
    labelKey: "meetings",
    query: "meeting",
    Icon: AttendeeOutlineIcon,
    iconColorClass: "text-gray-500 dark:text-slate-400",
  },
  {
    labelKey: "attachments",
    query: "attachments",
    Icon: PaperclipIcon,
    iconColorClass: "text-gray-500 dark:text-slate-400",
  },
];

// border/bg/text below reuse color.js's per-color maps (already fully
// spelled out there, so Tailwind's scanner picks them up regardless of
// which color is chosen at runtime). There's no existing hover-variant export
// to reuse for the last bit, and concatenating a "hover:" prefix onto a map
// value at runtime wouldn't work — Tailwind only emits CSS for class names it
// finds spelled out literally in scanned source, and a template-built string
// like `hover:${bgColor[accentColor].light}` never appears as such anywhere.
// So this stays a complete literal string here, one full string per accent
// color option (matching AccentColor.jsx's choices). Focus rings deliberately
// stay out of this map — every focusable element on this page shares the
// same accent-colored ring via focusRingClass instead (see its definition),
// so this chip doesn't need its own entry here.
const QUICK_FILTER_ACCENT_INTERACTIVE = {
  blue: "hover:bg-blue-100/60 dark:hover:bg-blue-500/20",
  rose: "hover:bg-rose-100/60 dark:hover:bg-rose-500/20",
  green: "hover:bg-green-100/60 dark:hover:bg-green-500/20",
  teal: "hover:bg-teal-100/60 dark:hover:bg-teal-500/20",
  indigo: "hover:bg-indigo-100/60 dark:hover:bg-indigo-500/20",
  violet: "hover:bg-violet-100/60 dark:hover:bg-violet-500/20",
  orange: "hover:bg-orange-100/60 dark:hover:bg-orange-500/20",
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
  const seriesId =
    event.recurringEventId || (event.recurrence ? event.id : null);
  return seriesId ? `${seriesId}-${event.calendarId || "primary"}` : null;
};

const eventKeyOf = (event) => `${event.id}-${event.calendarId || "primary"}`;

// `accent` distinguishes a search result's date-group headers (Today,
// Tomorrow, month names) from the browse page's plain gray section titles
// (Quick filters, Recent searches, ...) — only the former pick up the user's
// accent color.
const SectionTitle = ({ children, action, accent }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="flex items-center justify-between px-2.5">
      <h3
        className={`text-[11px] font-medium uppercase tracking-wide ${
          accent
            ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
            : "text-gray-400 dark:text-slate-400"
        }`}
      >
        {children}
      </h3>
      {action}
    </div>
  );
};

const SearchPage = ({
  onClose,
  initialQuery,
  confirmedEventList,
  currentMonth,
  currentYear,
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
  isGoogleSignedIn,
  googleEmail,
  googleCalendarList,
  googleCalendarEnabledIds,
  isOutlookSignedIn,
  outlookEmail,
  outlookCalendarList,
  outlookCalendarEnabledIds,
  isZoomSignedIn,
  zoomEmail,
}) => {
  const { t, language } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  // Shared focus-ring classes for every focusable element on this page —
  // outlineColor's classes are plain (non-focus-prefixed) literal strings
  // pre-written in color.js (so Tailwind's static scanner picks them up);
  // pairing them with the fixed focus-visible:outline-2 width utility is
  // what makes the ring only show up for keyboard focus (not a mouse click),
  // in the user's chosen accent color, same trick BackButton already relies
  // on.
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;
  // Seeded from CalendarSearchBar's recent-searches dropdown (clicking a
  // recent query there jumps straight into this page already searching for
  // it) — undefined/empty for every other entry point (Cmd/Ctrl+K, the
  // plain click-to-open), which still lands on the blank browse page as
  // before.
  const [query, setQuery] = useState(initialQuery || "");
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
  const [activeIndex, setActiveIndex] = useState(0);
  const [remoteResults, setRemoteResults] = useState([]);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  // Live per-calendar status for the in-flight remote search — one entry per
  // calendar buildSearchSources found enabled, filled in as
  // searchProviderEvents' onCalendarProgress callback reports each one done.
  const [searchSources, setSearchSources] = useState([]);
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
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  // null means "every calendar" (the default, unfiltered state) — narrowed
  // to an explicit Set of searchSourceKey values only once the user
  // unchecks at least one calendar in FilterPanel. Collapsed back to null
  // once every calendar is checked again (see handleToggleCalendarKey),
  // so "all boxes checked" and "no filter applied" stay the same state.
  const [selectedCalendarKeys, setSelectedCalendarKeys] = useState(null);
  // Key (see eventKeyOf) of the single result row currently expanded inline
  // into its full detail card, or null if none is. Only one at a time,
  // mirroring the accordion default in the main day list.
  const [openEventKey, setOpenEventKey] = useState(null);
  const inputRef = useRef(null);
  const activeRowRef = useRef(null);
  const latestQueryRef = useRef("");
  // AbortController for whichever remote search is currently in flight — a
  // new query change aborts it (see the debounce effect below) so a slow
  // response for a since-abandoned filter never wastes bandwidth/API quota
  // racing a newer one. latestQueryRef already guards state updates against
  // a stale response landing late, so this isn't needed for correctness,
  // only to actually stop the superseded request instead of just ignoring
  // its result.
  const remoteSearchAbortRef = useRef(null);
  // The popover itself and the whole search box (input, chips, and the
  // filter/close buttons all live inside it) — excluded from the click-
  // outside listener below (see its own comment) so neither the filter
  // button's own onClick (which already toggles isFilterPanelOpen) nor a
  // click into the query itself gets instantly undone by that listener
  // treating the same click as "outside".
  const filterPanelRef = useRef(null);
  const filterButtonRef = useRef(null);
  const searchBoxRef = useRef(null);
  // The just-expanded card (see openEventKey, below) — focused once it
  // mounts so Tab continues from inside it instead of from wherever the
  // clicked row used to be before it unmounted.
  const expandedCardRef = useRef(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  // Past this length the search icon's left gutter (pl-9, see the bar
  // below) is better spent on chip/text room than on a decorative icon —
  // the box's border and placeholder already make it obvious this is a
  // search field without it.
  const isQueryTooLongForIcon = trimmedQuery.length > 20;
  // Quick filters/Recent searches/Suggestions/Upcoming events are the
  // browse-mode shortcuts for when there's nothing else on screen yet. The
  // filter panel is the same feature at a coarser zoom level ("full
  // control" instead of one-click shortcuts) — it floats as a popover over
  // this section (see its rendering below) rather than replacing it, so
  // there's no need to hide this while it's open. Once a filter (or typed
  // query) is actually picked, isSearching flips true and the live-results
  // branch takes over instead, panel or no panel.
  const showBrowseSection = !isSearching;

  // Every operator chip (attendee:/from:/has:/...) recognized in the
  // current query, blanket rule — any "field:value" counts the instant a
  // value character follows the colon. Used for the things that don't need
  // to wait for the user to finish typing a *valid* value: the Filters
  // badge count, the predicate the search itself runs (via searchEvents),
  // and typo detection (a typo is still "a complete token", just an
  // unrecognized one). Recomputed straight from `query` so all three stay
  // in sync with it, without waiting on the debounced remote search below.
  const queryChips = useMemo(() => parseSearchQuery(query).chips, [query]);

  // The stricter subset of queryChips that should actually render as an
  // inline pill inside the search bar right now — see getConfirmedChips's
  // own comment for why this has to be pickier than "parses as a chip"
  // (converting "duration:u" into a pill after one keystroke would be
  // exactly the "UI interrupting the user's keyboard workflow" this is
  // meant to avoid).
  const confirmedChips = useMemo(() => getConfirmedChips(query), [query]);

  // Whatever's left of the query once every confirmed chip's own text is
  // pulled out — this, not the raw `query`, is what the search bar's actual
  // <input> displays and edits; confirmed chips render as separate pill
  // elements before it (see the render below).
  const leftoverText = useMemo(
    () => getUnconfirmedQueryText(query, confirmedChips),
    [query, confirmedChips],
  );

  // Rebuilds the full query string from the current confirmed chips plus a
  // new leftover-text value — the inverse of the split above, and the only
  // path that's allowed to call setQuery for an edit that originates in the
  // trailing <input> (typing, autocomplete picks, chip-boundary Backspace).
  // Chips already in the query re-parse identically on the next render (see
  // getConfirmedChips), so this round-trips safely.
  const commitLeftoverText = (newLeftoverText) => {
    const prefix = confirmedChips.map((chip) => chip.raw).join(" ");
    setQuery(prefix ? `${prefix} ${newLeftoverText}` : newLeftoverText);
  };

  // Segments for coloring operator syntax inline, directly inside the
  // trailing <input> — an in-progress "field:" prefix, or a completed-but-
  // unrecognized token (a typo, still showing the did-you-mean banner
  // below) both stay as plain leftover text rather than a pill, so this
  // still has something to color even though confirmed tokens never reach
  // it. Recomputed off leftoverText (not the full query) since that's what
  // the input itself now renders.
  const highlightSegments = useMemo(() => {
    const { chips } = parseSearchQuery(leftoverText);
    return chips.length ? tokenizeQueryForHighlight(leftoverText) : null;
  }, [leftoverText]);

  // Badge count for the Filters toggle button: every operator chip
  // FilterPanel itself can produce (when:/has:/attendee:/from:), plus the
  // calendar-source selection when it's been narrowed from "all".
  const activeFilterCount =
    queryChips.filter((chip) =>
      [
        "when",
        "has",
        "attendee",
        "attendees",
        "from",
        "time",
        "duration",
        "rsvp",
        "status",
        "awaiting",
        "recurring",
        "size",
        "platform",
        "location",
        "conflicts",
        "organizer",
        "external",
        "description",
        "filetype",
        "color",
      ].includes(chip.field),
    ).length + (selectedCalendarKeys !== null ? 1 : 0);
  // Mirrors the input's own internal horizontal scroll position onto the
  // highlight overlay — a native text input scrolls its overflowing text
  // itself (there's no way to hook into that except this event), and
  // without tracking it the colored overlay would drift out of alignment
  // with the real (invisible) text underneath once the query outgrows the
  // input's width.
  const [inputScrollLeft, setInputScrollLeft] = useState(0);

  // Drives the field-value autocomplete dropdown (see FieldValueAutocomplete)
  // and the "unknown value" hint below — both keyed off where the caret
  // actually is, which the input's own onSelect keeps this in sync with
  // (fires on every keyboard/mouse caret move, not just typing).
  const [caretIndex, setCaretIndex] = useState(0);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [autocompleteActiveIndex, setAutocompleteActiveIndex] = useState(0);
  // Remembers which exact token position the user last hit Escape on, so
  // the dropdown stays closed for that token until they move the caret
  // elsewhere — without this it would reopen on the very next re-render
  // (nothing else about the query/caret changed).
  const [dismissedTokenKey, setDismissedTokenKey] = useState(null);
  // The raw text of a "did you mean" hint the user dismissed via its own
  // close button — compared by exact substring, so editing the token at all
  // (which changes its raw text) naturally un-dismisses it.
  const [dismissedChipTypoRaw, setDismissedChipTypoRaw] = useState(null);
  // A proper LIFO undo history for query *removals* — every explicit
  // removal (a single chip's ×, Backspace-removes-last-chip, Escape's
  // clear-to-browse-page shortcut, the × clear button) pushes the query as
  // it was right before that removal via pushUndoSnapshot (called at each
  // of those call sites, not inferred here). One Undo/Ctrl+Z pops exactly
  // one step — remove duration:under-30 then time:morning then when:today
  // one at a time, and three undos in a row bring each one back in reverse
  // order, the same way a text editor's undo stack would. A single-slot
  // "last removed" tracker can't do this: it would only ever be able to
  // restore whichever chip happened to be removed *last*.
  const [undoStack, setUndoStack] = useState([]);
  // Which of the two things that push onto undoStack most recently did so —
  // a plain removal (chip ×, Backspace, Escape/Back's clear-to-browse-page,
  // the × clear button) or an automatic natural-language conversion (see the
  // effect below) — so the toast that follows can show the right icon/copy
  // for whichever one it actually was, while both still share the exact
  // same stack/Undo button/6s dismiss.
  const [lastUndoReason, setLastUndoReason] = useState("removal");
  // Guards against the query *growing* being misread as "new content typed"
  // (see the effect below, which invalidates the whole stack on growth) —
  // set right before handleUndoClear's own setQuery call, which also grows
  // the query (that's what restoring a removal looks like), so that one
  // specific growth needs to be exempted from the same check.
  const isRestoringUndoRef = useRef(false);
  const previousQueryForUndoRef = useRef(query);
  const undoDismissTimerRef = useRef(null);

  const pushUndoSnapshot = (previousQuery, reason = "removal") => {
    if (!previousQuery.trim()) return;
    // Capped rather than unbounded — nothing past a handful of steps back
    // is a snapshot anyone's realistically trying to reach via undo, and an
    // unbounded array here would just be a slow memory leak for a session
    // with a lot of searching.
    setUndoStack((stack) => [...stack, previousQuery].slice(-10));
    setLastUndoReason(reason);
    clearTimeout(undoDismissTimerRef.current);
    // Auto-dismiss the whole history rather than letting it linger forever
    // — long enough to register and act on, short enough that it doesn't
    // become a stale offer to restore a removal from way earlier in the
    // session. Every new removal within the window pushes this back out.
    undoDismissTimerRef.current = setTimeout(() => setUndoStack([]), 6000);
  };

  // New content — typed fresh, an autocomplete pick, a quick filter/recent
  // search, a FilterPanel selection — invalidates the whole pending undo
  // history instead of just leaving it stale: handleUndoClear replaces the
  // *entire* query with a popped snapshot, so leaving stale entries around
  // would risk silently discarding content the user added after the
  // removal they're not even trying to undo. A removal never grows the
  // query, so comparing trimmed lengths is enough to tell "content was
  // added" apart from "content was removed" without needing to know which
  // specific call site was responsible — except undo's own restore, which
  // also grows the query and has to explicitly opt out via the ref above.
  useEffect(() => {
    const previous = previousQueryForUndoRef.current;
    previousQueryForUndoRef.current = query;

    if (isRestoringUndoRef.current) {
      isRestoringUndoRef.current = false;
      return;
    }

    if (query.trim().length > previous.trim().length) {
      setUndoStack([]);
      clearTimeout(undoDismissTimerRef.current);
    }
  }, [query]);

  useEffect(() => () => clearTimeout(undoDismissTimerRef.current), []);

  const handleUndoClear = () => {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    isRestoringUndoRef.current = true;
    setUndoStack((stack) => stack.slice(0, -1));
    setQuery(previous);
    inputRef.current?.focus();
  };

  // Cmd/Ctrl+Z is the standard keyboard undo gesture — window-level (like
  // the Escape handler below) so it fires regardless of which element on
  // the page currently has focus, matching how a browser's own native undo
  // wouldn't be scoped to one field either. Only intercepted while there's
  // actually something to restore, so it doesn't swallow e.g. an in-progress
  // native text-edit undo inside some other focused field on the page.
  useEffect(() => {
    if (!undoStack.length) return;

    const onKeyDown = (e) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        handleUndoClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoStack]);

  // activeToken/caretIndex are read against leftoverText (what the <input>
  // actually contains), not the full query — a raw DOM selectionStart is
  // only ever meaningful relative to whatever string the browser's own
  // input element currently holds.
  const activeToken = useMemo(
    () => findTokenAtCaret(leftoverText, caretIndex),
    [leftoverText, caretIndex],
  );
  const autocompleteSuggestions = useMemo(
    () =>
      activeToken && hasFixedVocabulary(activeToken.field)
        ? getFieldValueSuggestions(activeToken.field, activeToken.value)
        : [],
    [activeToken],
  );
  const activeTokenKey = activeToken
    ? `${activeToken.start}:${activeToken.field}`
    : null;
  const isAutocompleteOpen =
    isInputFocused &&
    !isFilterPanelOpen &&
    autocompleteSuggestions.length > 0 &&
    activeTokenKey !== dismissedTokenKey;

  useEffect(() => {
    setAutocompleteActiveIndex(0);
  }, [activeTokenKey]);

  // Natural-language search: after typing pauses, recognized phrases in the
  // still-unconfirmed leftover text ("next week", "google meet", "with
  // Amit", ...) rewrite themselves into the same field:value operator syntax
  // a hand-typed chip uses — getConfirmedChips then pills them up on the very
  // next render exactly like any other chip, no separate rendering path
  // needed. Skipped while the field-value autocomplete dropdown is open —
  // that's a different, higher-priority "still editing this token" signal,
  // and firing both at once would show contradictory UI for the same word.
  // Idempotent by construction (see translateNaturalLanguageQuery): once a
  // phrase converts, the resulting tokens confirm into pills and leave the
  // effect nothing left to re-match, so this can't loop.
  useEffect(() => {
    if (!leftoverText.trim() || isAutocompleteOpen) return;

    const timer = setTimeout(() => {
      const result = translateNaturalLanguageQuery(leftoverText);
      if (
        result.matches.length > 0 &&
        result.query.trim() !== leftoverText.trim()
      ) {
        // Reuses the same undo-stack machinery a chip removal does (see
        // pushUndoSnapshot/isRestoringUndoRef above) — an automatic rewrite
        // the user didn't explicitly ask for needs the same one-click way
        // back if it guessed wrong, and isRestoringUndoRef is exactly the
        // signal that tells the length-based invalidation effect (below)
        // this particular growth is not "new content typed", the same way
        // it already exempts handleUndoClear's own restore.
        pushUndoSnapshot(query, "nlConvert");
        isRestoringUndoRef.current = true;
        commitLeftoverText(result.query);
      }
    }, NL_CONVERT_DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftoverText, isAutocompleteOpen]);

  // Inserts the picked suggestion's id in place of whatever partial value
  // was typed for the active token, with a trailing space so typing
  // continues straight into the next word instead of extending the value
  // that was just completed. The chosen id is always a real vocabulary
  // value, so this new token confirms into a pill on the very next render —
  // no explicit caret bookkeeping needed here, the browser's own default
  // (cursor at the end of whatever's left in the now-shorter <input>) is
  // already the right place to keep typing from.
  const applyAutocompleteSuggestion = (option) => {
    if (!activeToken || !option) return;
    const before = leftoverText.slice(0, activeToken.start);
    const after = leftoverText.slice(activeToken.end).replace(/^\s+/, "");
    commitLeftoverText(`${before}${activeToken.field}:${option.id} ${after}`);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (e) => {
    if (isAutocompleteOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setAutocompleteActiveIndex((prev) =>
          e.key === "ArrowDown"
            ? (prev + 1) % autocompleteSuggestions.length
            : (prev - 1 + autocompleteSuggestions.length) %
              autocompleteSuggestions.length,
        );
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        applyAutocompleteSuggestion(
          autocompleteSuggestions[autocompleteActiveIndex],
        );
      } else if (e.key === "Escape") {
        // Closes just the dropdown — stopPropagation keeps this from also
        // reaching the window-level Escape handler below, which would
        // otherwise clear the whole query/close the page for the same
        // keypress.
        e.stopPropagation();
        setDismissedTokenKey(activeTokenKey);
      }
      return;
    }

    // Backspace against an empty trailing input steps back into the chip
    // row instead of doing nothing — the same "delete the last tag" affordance
    // most chip/tag inputs give, so removing a just-confirmed chip doesn't
    // require reaching for its own small × button.
    if (
      e.key === "Backspace" &&
      leftoverText === "" &&
      confirmedChips.length > 0
    ) {
      e.preventDefault();
      handleRemoveQueryChip(confirmedChips[confirmedChips.length - 1]);
    }
  };

  // Every completed operator token whose value isn't recognized but is
  // close enough to a real one to suggest a fix for (see
  // findSuggestableChipTypos) — suppressed while the autocomplete dropdown
  // for that same token is open (the user is still mid-edit, so the two
  // would otherwise show contradictory UI for the same word at once).
  const chipTypos = useMemo(
    () => findSuggestableChipTypos(queryChips),
    [queryChips],
  );
  const visibleChipTypo = isAutocompleteOpen
    ? null
    : chipTypos.find((chip) => chip.raw !== dismissedChipTypoRaw) || null;

  const applyChipTypoFix = (chipTypo) => {
    setQuery((prev) =>
      replaceQueryToken(
        prev,
        chipTypo.raw,
        `${chipTypo.field}:${chipTypo.suggestion}`,
      ),
    );
    inputRef.current?.focus();
  };

  const handleRemoveQueryChip = (chip) => {
    pushUndoSnapshot(query);
    setQuery((prev) => removeQueryToken(prev, chip.raw));
    inputRef.current?.focus();
  };

  // FilterPanel's onQueryChange covers both directions — picking a value
  // adds/replaces a chip, turning one off (or Clear all/Reset) removes one.
  // Only the latter should feed the undo stack (comparing lengths is enough
  // to tell them apart, same as the effect above that invalidates it on
  // growth) — snapshotting on every single filter pick would let "undo"
  // revert a filter the user just deliberately added, not the removal
  // they're actually trying to recover from.
  const handleFilterPanelQueryChange = (nextQuery) => {
    if (nextQuery.trim().length < query.trim().length) {
      pushUndoSnapshot(query);
    }
    setQuery(nextQuery);
  };

  // Every calendar FilterPanel can offer a checkbox for, independent of
  // whether a search is currently running — unlike `searchSources` below
  // (which only exists for the lifetime of one query, to drive per-calendar
  // progress), this needs to be available while the user is still on the
  // browse page deciding what to filter by.
  const filterableSources = useMemo(
    () =>
      buildSearchSources({
        isGoogleSignedIn,
        googleCalendarList,
        googleEnabledIds: googleCalendarEnabledIds,
        isOutlookSignedIn,
        outlookCalendarList,
        outlookEnabledIds: outlookCalendarEnabledIds,
        isZoomSignedIn,
      }),
    [
      isGoogleSignedIn,
      googleCalendarList,
      googleCalendarEnabledIds,
      isOutlookSignedIn,
      outlookCalendarList,
      outlookCalendarEnabledIds,
      isZoomSignedIn,
    ],
  );

  // Unchecking a calendar for the first time narrows selectedCalendarKeys
  // from "all" (null) down to every other known calendar; re-checking the
  // last excluded one collapses it straight back to null rather than
  // leaving an explicit set that happens to contain everything.
  const handleToggleCalendarKey = (key) => {
    setSelectedCalendarKeys((prev) => {
      const allKeys = filterableSources.map((source) => source.key);
      const base = prev === null ? new Set(allKeys) : new Set(prev);
      if (base.has(key)) {
        base.delete(key);
      } else {
        base.add(key);
      }
      return base.size === allKeys.length ? null : base;
    });
  };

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
      setSearchSources([]);
      return;
    }

    setRemoteResults([]);
    setIsRemoteLoading(true);
    setSearchSources(
      buildSearchSources({
        isGoogleSignedIn,
        googleCalendarList,
        googleEnabledIds: googleCalendarEnabledIds,
        isOutlookSignedIn,
        outlookCalendarList,
        outlookEnabledIds: outlookCalendarEnabledIds,
        isZoomSignedIn,
      }),
    );

    const timer = setTimeout(() => {
      runRemoteSearch(trimmedQuery);
    }, REMOTE_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      // Cancel whatever this query still has in flight — runs both when the
      // query changes again (before a new timer/request replaces it) and on
      // unmount. Without this, a slow response for a since-abandoned filter
      // (e.g. "Today" while the user has already clicked "Tomorrow") keeps
      // consuming bandwidth/API quota in the background after nothing on
      // screen cares about its result anymore.
      remoteSearchAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedQuery]);

  // Fires the actual remote search for `queryToRun` and wires its per-
  // calendar progress into searchSources/remoteResults. Shared by the
  // debounced query-driven search above and handleRetryFailedSources below.
  // `calendarIds` (per-provider arrays), when passed, scopes the request to
  // just those calendars instead of every enabled one — used by a "retry
  // failed" rerun so it doesn't refetch calendars that already succeeded.
  // latestQueryRef guards every state update against a stale response: it's
  // updated synchronously the instant a newer query effect starts, so a
  // response for an old/superseded query landing late is simply dropped
  // instead of clobbering the newer query's state.
  const runRemoteSearch = (queryToRun, calendarIds) => {
    // A smart-filter (date range/property) or chip query's server fetch is
    // an unfiltered candidate set — see searchProviderEvents — so a
    // per-calendar `items` list here is every event in range, not every
    // match. Filtering it the same way searchResults does below keeps the
    // progress panel's count honest instead of showing raw candidate totals
    // as if they were matches.
    const hasClientSideFilter =
      Boolean(getSmartFilter(queryToRun.trim().toLowerCase())) ||
      parseSearchQuery(queryToRun).chips.length > 0;

    const handleCalendarProgress = ({ provider, calendarId, items, error }) => {
      if (latestQueryRef.current !== queryToRun) return;
      const key = searchSourceKey(provider, calendarId);
      // A non-recurring event has nothing to expand, so Google's "expanded
      // occurrences" and "series masters" halves (see searchGoogleEvents)
      // both return it identically — mergeCalendarProgress concatenates the
      // two halves' `items` without deduping, so every one-off match here
      // arrives twice. Dedupe the same way the final rendered list does
      // (dedupeSearchResults), or this source's count double-counts them.
      const dedupedItems = dedupeSearchResults(items);
      // `items` now always includes cancelled events (the fetch layer no
      // longer strips them — see store/services/index.js and outlook.js) so
      // that a `status:cancelled` filter has something to find. Excluding
      // them is this layer's job instead: searchEvents already does that by
      // default (see searchUtils.js) for the chip/smart-filter branch below,
      // so only the plain-text branch — which skips searchEvents entirely,
      // trusting the provider's own server-side text match — needs its own
      // explicit filter here.
      const matchedItems = hasClientSideFilter
        ? searchEvents(dedupedItems, queryToRun)
        : dedupedItems.filter((event) => event.status !== "cancelled");
      setSearchSources((prev) =>
        prev.map((source) =>
          source.key === key
            ? {
                ...source,
                status: error ? "error" : "done",
                count: matchedItems.length,
              }
            : source,
        ),
      );
      if (dedupedItems.length) {
        // The chip/smart-filter branch pushes the deduped (cancelled-
        // inclusive) items — safe, since searchResults' own memo re-derives
        // remoteMatches via searchEvents (cancelled-aware) on every change
        // to remoteResults, not just once here. The plain-text branch has no
        // such re-derivation downstream (remoteMatches uses remoteResults
        // as-is — see the searchResults memo), so it must push the
        // already-filtered matchedItems instead, or a cancelled event would
        // leak into the results for the lifetime of that search.
        setRemoteResults((prev) => [
          ...prev,
          ...(hasClientSideFilter ? dedupedItems : matchedItems),
        ]);
      }
    };

    // Own AbortController per call — a plain (unscoped) run replaces
    // whatever the debounce effect's cleanup didn't already abort; a scoped
    // "retry failed" run gets its own too, so changing the query mid-retry
    // cancels that as well (the debounce effect's cleanup aborts whatever
    // remoteSearchAbortRef currently points to on every query change).
    const controller = new AbortController();
    remoteSearchAbortRef.current = controller;

    setIsRemoteLoading(true);
    searchProviderEvents(queryToRun, {
      onCalendarProgress: handleCalendarProgress,
      calendarIds,
      signal: controller.signal,
    })
      .then((items) => {
        if (latestQueryRef.current !== queryToRun) return;
        // A scoped retry's `items` only covers the retried calendars, not
        // the whole query — the per-calendar appends above already merged
        // those in, so overwriting with just this subset here would drop
        // every other calendar's results. Only a full (unscoped) run's list
        // is authoritative over the complete result set.
        if (!calendarIds) setRemoteResults(items);
      })
      .catch((error) => {
        // An abort here means this exact run was superseded (query changed
        // mid-flight) — expected, not worth logging as a failure.
        if (axios.isCancel(error)) return;
        console.log("Unable to search provider events:", error);
      })
      .finally(() => {
        if (latestQueryRef.current === queryToRun) setIsRemoteLoading(false);
      });
  };

  // "Retry failed" banner action: flips just the errored sources back to
  // "searching" and reruns the query scoped to only those calendars —
  // calendars that already succeeded are left untouched.
  const handleRetryFailedSources = () => {
    if (!trimmedQuery) return;
    const failedSources = searchSources.filter(
      (source) => source.status === "error",
    );
    if (!failedSources.length) return;

    const calendarIds = {
      google: failedSources
        .filter((source) => source.provider === "google")
        .map((source) => source.calendarId),
      outlook: failedSources
        .filter((source) => source.provider === "outlook")
        .map((source) => source.calendarId),
      zoom: failedSources
        .filter((source) => source.provider === "zoom")
        .map((source) => source.calendarId),
    };

    setSearchSources((prev) =>
      prev.map((source) =>
        source.status === "error" ? { ...source, status: "pending" } : source,
      ),
    );
    runRemoteSearch(trimmedQuery, calendarIds);
  };

  // Loads the next 6-month occurrence window for the current query and
  // appends it to the existing results. Only the occurrence-expanding
  // requests fire — the unbounded masters half is already loaded.
  const handleShowMoreMonths = async () => {
    if (isLoadingMore || !trimmedQuery) return;

    const queryAtCall = trimmedQuery;
    const fromMonths = SEARCH_OCCURRENCE_WINDOW_MONTHS * loadedWindowCount;
    const timeMin = dayjs()
      .add(fromMonths, "month")
      .startOf("day")
      .utc()
      .format();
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
    // provider's own server-side match. A smart filter's or chip query's
    // remote fetch is an unfiltered date/candidate set instead (see
    // searchProviderEvents), so it still needs the same client-side filter
    // applied here.
    const remoteMatches =
      getSmartFilter(trimmedQuery.toLowerCase()) || queryChips.length
        ? searchEvents(remoteResults, trimmedQuery)
        : remoteResults;

    const merged = sortSearchResults(
      dedupeSearchResults(mergeEventLists(localMatches, remoteMatches)),
    );

    if (selectedCalendarKeys === null) return merged;
    return merged.filter((event) =>
      selectedCalendarKeys.has(
        searchSourceKey(event.provider, event.calendarId),
      ),
    );
  }, [
    confirmedEventList,
    remoteResults,
    trimmedQuery,
    queryChips,
    selectedCalendarKeys,
  ]);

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
        entry = {
          kind: "series",
          seriesKey,
          event,
          count: 0,
          hasUpcoming: false,
        };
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
        dayjs(getEventStart(b.event)).valueOf(),
    );
  }, [searchResults]);

  // Date sections for the top-level list: Today and Tomorrow always lead,
  // regardless of where they fall chronologically among the matches (a "this
  // week" search sorts oldest-first, so Today would otherwise land at the
  // bottom), then one section per month in chronological order. `labelKey`
  // marks the translatable sections so they re-label on language change
  // without being a memo dependency; the `index` carried per item is
  // re-derived below to match this final on-screen order (see that
  // comment), which is what arrow-key navigation actually runs over via
  // visualTopLevelResults. Grouping by a key map (rather than a contiguous
  // scan) also merges a month's matches into one section even when Today/
  // Tomorrow used to split them.
  const groupedTopLevelResults = useMemo(() => {
    const today = dayjs();
    const tomorrow = today.add(1, "day");
    const thisYear = today.year();
    const groupsByKey = new Map();
    const keyOrder = [];

    topLevelResults.forEach((item) => {
      const start = dayjs(getEventStart(item.event));
      let groupKey;
      let labelKey = null;
      let label = null;

      if (start.isSame(today, "day")) {
        groupKey = "today";
        labelKey = "today";
        // Today's header spells out the actual date alongside the relative
        // label — the only group that does, matching the reference design.
        label = new Intl.DateTimeFormat(language, {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(start.toDate());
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

      let group = groupsByKey.get(groupKey);
      if (!group) {
        group = { groupKey, key: groupKey, labelKey, label, items: [] };
        groupsByKey.set(groupKey, group);
        keyOrder.push(groupKey);
      }

      group.items.push(item);
    });

    const leadingKeys = ["today", "tomorrow"].filter((key) =>
      groupsByKey.has(key),
    );
    const remainingKeys = keyOrder.filter(
      (key) => key !== "today" && key !== "tomorrow",
    );

    // `index` is re-derived here, in this final on-screen order, rather
    // than reused from topLevelResults' chronological position: a plain-
    // text query has no date floor, so a past match can sort earliest in
    // topLevelResults while still being visually pushed after Today/
    // Tomorrow by the reorder above. Keying the arrow-key index off the
    // chronological position instead of this one used to desync the
    // highlighted row from the direction of travel — pressing Down could
    // jump the highlight to a row rendered above the current one. See
    // visualTopLevelResults below, which arrow-key navigation actually
    // walks.
    let runningIndex = 0;
    return [...leadingKeys, ...remainingKeys].map((key) => {
      const group = groupsByKey.get(key);
      return {
        ...group,
        items: group.items.map((item) => ({ item, index: runningIndex++ })),
      };
    });
  }, [topLevelResults, language]);

  // The flat sequence arrow-key navigation walks for the top-level search
  // results: groupedTopLevelResults' final on-screen order (Today/Tomorrow
  // first), not topLevelResults' raw chronological order — see the `index`
  // comment above.
  const visualTopLevelResults = useMemo(
    () =>
      groupedTopLevelResults.flatMap((group) =>
        group.items.map(({ item }) => item),
      ),
    [groupedTopLevelResults],
  );

  const seriesOccurrences = useMemo(() => {
    if (!openSeries) return [];
    // Exclude the raw master itself: its `start`/`end` is the series' first
    // occurrence ever, not a real upcoming date, so it's not a row worth
    // rendering — only concrete expanded occurrences (which never carry a
    // `recurrence` array) belong in this list. If the search window(s)
    // loaded so far don't contain one yet, the list below the header just
    // stays empty until "Show next 6 months" finds one.
    return searchResults.filter(
      (event) => seriesKeyOf(event) === openSeries.key && !event.recurrence,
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
    [confirmedEventList],
  );

  const suggestions = useMemo(
    () => getSearchSuggestions(confirmedEventList),
    [confirmedEventList],
  );

  // Arrow-key navigation runs over whichever list is on screen: the opened
  // series' occurrences, the collapsed top-level results, or the upcoming
  // section when not searching — except with the filter popover open, where
  // this stays empty on purpose: handleKeyDown's ArrowUp/ArrowDown branch
  // yanks focus back to the search input whenever it fires outside a result
  // row, which would otherwise hijack focus away from the popover's own
  // filter buttons.
  const navigableItems = useMemo(() => {
    if (!isSearching) {
      return isFilterPanelOpen
        ? []
        : upcomingEvents.map((event) => ({ kind: "single", event }));
    }
    if (openSeries) {
      return seriesOccurrences.map((event) => ({ kind: "single", event }));
    }
    return visualTopLevelResults;
  }, [
    isSearching,
    isFilterPanelOpen,
    openSeries,
    seriesOccurrences,
    visualTopLevelResults,
    upcomingEvents,
  ]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Window-level so it works even when focus has moved off the wrapper
  // (e.g. after removing a recent search). Escape backs out one level at a
  // time, same as the Back button: the filter popover first (it floats
  // above everything else), then an opened series, then a cleared query
  // back to the browse page, and only then does it close the page.
  useEffect(() => {
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      if (isFilterPanelOpen) {
        setIsFilterPanelOpen(false);
        inputRef.current?.focus();
      } else if (openEventKey) {
        setOpenEventKey(null);
        inputRef.current?.focus();
      } else if (openSeries) {
        setOpenSeries(null);
        inputRef.current?.focus();
      } else if (isSearching) {
        pushUndoSnapshot(query);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isFilterPanelOpen,
    isSearching,
    onClose,
    openEventKey,
    openSeries,
    query,
  ]);

  // Closes the filter popover when a click lands outside both it and the
  // button that opens it — the standard "click away to dismiss" a floating
  // panel needs since, unlike the old inline version, it now overlaps
  // rather than pushes the content beneath it.
  useEffect(() => {
    if (!isFilterPanelOpen) return;

    const onPointerDown = (e) => {
      if (
        filterPanelRef.current?.contains(e.target) ||
        // Covers the filter button, the query input, its chips, and the
        // clear/close buttons — a click anywhere in the search box itself
        // (not just the filter toggle) should never count as "outside",
        // so the user can keep editing the query while the panel stays
        // open instead of it closing out from under them.
        searchBoxRef.current?.contains(e.target) ||
        // DateRangeCalendar portals its popover straight into `.app` (to
        // escape this panel's own overflow clipping), which puts it
        // outside filterPanelRef's subtree — this marker is how it opts
        // back out of being treated as "outside click" here.
        e.target.closest?.("[data-filter-panel-popover]")
      ) {
        return;
      }
      setIsFilterPanelOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isFilterPanelOpen]);

  // Collapsing or closing an expanded card — via Enter on it, a plain
  // click, the detail overlay's own Back button, clicking outside an
  // AlertOverlay-based popup (e.g. RsvpOverlay's backdrop), anything —
  // unmounts whatever inside it currently holds focus. Chasing every
  // individual trigger for that one by one is whack-a-mole (each has its
  // own close handler, several layers deep), so this reacts to the symptom
  // directly: `focusout` bubbles even across removed descendants, and a
  // null relatedTarget means nothing else claimed focus — i.e. it fell
  // through to <body>, which is exactly what silently breaks arrow-key
  // navigation (only live while the input itself is focused). This is on
  // `document` rather than the page's own container because overlays like
  // AlertOverlay render via a portal to `.app` — a DOM sibling subtree, not
  // a descendant of this page — so their focusout wouldn't otherwise bubble
  // through it. The rAF lets whatever unmount/remount is in flight settle
  // first so this doesn't fight a focus call that's already headed
  // somewhere on purpose (e.g. the expand-to-detail-card one below).
  useEffect(() => {
    const onFocusOut = (e) => {
      if (e.relatedTarget !== null) return;
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          inputRef.current?.focus();
        }
      });
    };

    document.addEventListener("focusout", onFocusOut);
    return () => document.removeEventListener("focusout", onFocusOut);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
    setOpenEventKey(null);
  }, [trimmedQuery, openSeries]);

  const isInitialActiveIndexRef = useRef(true);
  useEffect(() => {
    // Skip on mount: activeIndex starts at 0, and the page should open
    // scrolled to its own top (Quick filters / the first result), not
    // jump straight to wherever the first navigable row happens to sit —
    // scrollIntoView below only makes sense once the user has actually
    // navigated.
    if (isInitialActiveIndexRef.current) {
      isInitialActiveIndexRef.current = false;
      return;
    }

    activeRowRef.current?.scrollIntoView({ block: "nearest" });
    // Arrow-key navigation can be driven from two places: the search input
    // (focus deliberately stays there so the user can keep typing while
    // browsing via the highlight) or a row itself once focus has landed on
    // one via Tab or a click. Only the latter case needs focus actively
    // moved along — detected here (rather than at keydown time) by checking
    // whether whatever currently holds focus is a nav row (see
    // SearchEventRow's data-nav-row) other than the new active one, since
    // the row this effect targets (activeRowRef) only exists once React has
    // re-rendered with the updated activeIndex.
    if (
      document.activeElement?.getAttribute?.("data-nav-row") &&
      document.activeElement !== activeRowRef.current
    ) {
      activeRowRef.current?.focus({ preventScroll: true });
    }
  }, [activeIndex]);

  // navigableItems can shrink for reasons other than a query/series change
  // (e.g. the debounced remote search merging in and dedupeSearchResults
  // collapsing a few rows) — without this, activeIndex could keep pointing
  // past the new end of the list, and handleActivateItem below would throw
  // trying to read .kind off the resulting undefined item.
  useEffect(() => {
    setActiveIndex((prev) =>
      navigableItems.length ? Math.min(prev, navigableItems.length - 1) : 0,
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
        setIsHolidaySectionLoading,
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
  // list is currently navigable (visualTopLevelResults / seriesOccurrences /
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
    // Collapsing unmounts the expanded card, taking whatever inside it held
    // focus down with it — the browser drops focus to <body> rather than
    // handing it anywhere useful, silently breaking arrow-key navigation
    // (which only engages while the input itself is focused). The Escape
    // path already refocuses the input after collapsing; this path (Enter
    // on the expanded card, or a plain click) needs the same.
    if (!isOpening) {
      inputRef.current?.focus();
    }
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

  // Up/Down always walk the list, no matter what on the page currently
  // holds focus (the input, a result row, a quick filter chip, "Clear
  // all", a Back button, ...) — nothing else on this page gives those two
  // keys any other meaning, so there's nothing to lose by not gating them.
  // Enter is narrower — only intercepted while the input itself is focused,
  // since a focused row's own Enter already activates it natively via the
  // browser's default button behavior. A focused chip/button (reached via
  // Tab rather than a row) is different: once Up/Down has been pressed
  // it's no longer the thing the user is navigating, so it shouldn't keep
  // eating Enter for itself. The block below sends focus back to the input
  // whenever Up/Down fires while some other control (not a row, which the
  // activeIndex effect below already keeps focus in sync with) holds
  // focus, so that control's own focus ring clears and the Enter branch's
  // `e.target === inputRef.current` check goes on to activate the
  // highlighted item instead.
  const handleKeyDown = (e) => {
    if (!navigableItems.length) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (
        e.target !== inputRef.current &&
        !e.target?.getAttribute?.("data-nav-row")
      ) {
        inputRef.current?.focus();
      }
      e.preventDefault();
      setActiveIndex((prev) =>
        e.key === "ArrowDown"
          ? (prev + 1) % navigableItems.length
          : (prev - 1 + navigableItems.length) % navigableItems.length,
      );
    } else if (e.key === "Enter" && e.target === inputRef.current) {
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
              query={isSearching ? trimmedQuery : ""}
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

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.15 }}
      className="w-full h-full flex flex-col"
      onKeyDown={handleKeyDown}
    >
      <div className="relative">
        {/* Used to be a flex row of three siblings — this box, a separate
            Filters button, a separate close button — each with its own
            border/padding. Now the filter toggle and page-close button live
            inside this same bordered box (pinned top-right, see the cluster
            below) instead: one shared border instead of three, and the
            width that used to go to two extra bordered buttons + the gaps
            between all three now goes to fitting more chips per row — the
            popup is only 350px wide, so that space matters. */}
        <label
          ref={searchBoxRef}
          htmlFor="search-events-input"
          className="relative block"
        >
          {!isQueryTooLongForIcon && (
            <SearchIcon className="text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
          )}
          {/* The bordered/rounded/focus-ring bar itself — used to live on
                the <input> directly, back when the input was the only thing
                in it. Now it also has to host confirmed-chip pills before
                the input (see confirmedChips/leftoverText above), wrapping
                onto further lines once a row fills up, so the box (and its
                padding reserving room for the icon/clear-button below) moved
                up to this wrapper instead. */}
          <div
            onKeyDown={handleChipRowKeyDown}
            onClick={(e) => {
              // A click on empty space in the bar (not on a chip's own
              // button) should behave like clicking a plain input anywhere
              // inside itself — focus the trailing text field.
              if (e.target === e.currentTarget) inputRef.current?.focus();
            }}
            style={{ borderWidth: 1 }}
            className={`flex flex-wrap items-center gap-0.5 ${isQueryTooLongForIcon ? "pl-2" : "pl-9"} pr-20 py-1.5 border-gray-200 dark:border-slate-700 ${isFilterPanelOpen ? "rounded-t-xl" : "rounded-xl"} w-full dark:bg-slate-800 transition-shadow duration-150 ${focusRingClass}`}
          >
            {confirmedChips.map((chip, index) => (
              <button
                key={`${chip.raw}-${index}`}
                type="button"
                onClick={() => handleRemoveQueryChip(chip)}
                className={`flex items-center gap-1 max-w-full shrink-0 text-[11px] leading-none font-medium pl-2 pr-1.5 py-1 rounded-full ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${focusRingClass}`}
              >
                <span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">
                  <span className="text-gray-500 dark:text-slate-400 mr-0.5">
                    {chip.field}:
                  </span>
                  <span
                    className={`font-semibold ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                  >
                    {chip.value}
                  </span>
                </span>
                <CloseSolidIcon className="w-2.5 h-2.5 shrink-0 opacity-70 text-gray-500 dark:text-slate-400" />
              </button>
            ))}
            {/* The live-editable remainder — plain search words, an
                  in-progress "field:" token not yet valid enough to confirm,
                  or a completed-but-unrecognized one (flagged separately by
                  the did-you-mean banner below). min-w so it always claims
                  enough room to keep typing in, wrapping to its own line
                  once a row of chips leaves less than that free. */}
            <div className="relative flex-1 min-w-[80px]">
              <input
                id="search-events-input"
                ref={inputRef}
                type="text"
                value={leftoverText}
                onChange={(e) => {
                  commitLeftoverText(e.target.value);
                  setInputScrollLeft(e.target.scrollLeft);
                }}
                onScroll={(e) => setInputScrollLeft(e.currentTarget.scrollLeft)}
                // Fires on every caret move, keyboard or mouse — the single
                // signal findTokenAtCaret needs to know which token (if
                // any) the autocomplete dropdown should be driven by.
                onSelect={(e) => setCaretIndex(e.target.selectionStart)}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                onKeyDown={handleInputKeyDown}
                role="combobox"
                aria-expanded={isAutocompleteOpen}
                aria-autocomplete="list"
                aria-controls="search-field-autocomplete-listbox"
                aria-activedescendant={
                  isAutocompleteOpen
                    ? `search-field-autocomplete-option-${autocompleteSuggestions[autocompleteActiveIndex]?.id}`
                    : undefined
                }
                spellCheck={false}
                autoComplete="off"
                style={{
                  // The real text is made invisible whenever there's a
                  // colored overlay to show instead (see highlightSegments/
                  // the div right below this) — the caret itself stays
                  // visible via the caret-* classes below, set explicitly
                  // rather than left to "currentColor", which would
                  // otherwise resolve against this same (transparent)
                  // color and disappear along with the text.
                  color: highlightSegments ? "transparent" : undefined,
                }}
                className="block w-full min-w-0 p-0 border-0 bg-transparent text-sm text-gray-600 caret-gray-600 dark:caret-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-400 dark:text-slate-200 placeholder:font-light placeholder:text-sm focus:outline-none focus:ring-0"
                placeholder={
                  confirmedChips.length === 0
                    ? t("searchEventsPlaceholder")
                    : ""
                }
              />
              {/* Colored mirror of the input's own text, layered on top of
                  it — the input's real text is transparent (see above) so
                  only this shows. pointer-events-none lets clicks/drags fall
                  straight through to the real input underneath. Must match
                  the input's font exactly (text-sm included — this is a
                  sibling of the input, not a descendant, so it doesn't pick
                  that up via inheritance) or the two visibly drift apart;
                  inputScrollLeft keeps it aligned once the leftover text
                  outgrows the input's width and starts scrolling
                  internally. */}
              {highlightSegments && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center pointer-events-none text-sm"
                >
                  {/* overflow-hidden lives on this inner wrapper rather
                      than the one above: overflow clips to a box's own
                      edges, and this wrapper's edges are exactly the visible
                      input area, so a translated span clips right there
                      instead of bleeding into neighboring chips. */}
                  <div className="w-full h-full overflow-hidden">
                    {/* inline-block, not the default inline: CSS transform
                      has no visual effect on non-replaced inline elements.
                      This used to be a flex item (a direct child of the old
                      single-div overlay), which auto-blockified it and hid
                      the issue — once it moved under this plain-block
                      wrapper (see above), the translateX below silently
                      stopped moving anything. */}
                    <span
                      className="whitespace-pre inline-block"
                      style={{ transform: `translateX(-${inputScrollLeft}px)` }}
                    >
                      {highlightSegments.map((segment, index) => {
                        if (segment.type === "field") {
                          return (
                            <span
                              key={index}
                              className="text-gray-500 dark:text-slate-400"
                            >
                              {segment.text}
                            </span>
                          );
                        }
                        if (segment.type === "value") {
                          // Color only, deliberately no font-weight
                          // change: this overlay sits on top of the real
                          // (invisible, regular-weight) input text, and
                          // the browser still positions the native caret
                          // against that real text's character widths — a
                          // bolder value here would render wider than the
                          // regular-weight text underneath it, making the
                          // visible caret drift out of alignment with the
                          // colored glyphs above it.
                          return (
                            <span
                              key={index}
                              className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                            >
                              {segment.text}
                            </span>
                          );
                        }
                        return (
                          <span
                            key={index}
                            className="text-gray-600 dark:text-slate-200"
                          >
                            {segment.text}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                </div>
              )}
              {isAutocompleteOpen && (
                <FieldValueAutocomplete
                  suggestions={autocompleteSuggestions}
                  activeIndex={autocompleteActiveIndex}
                  onHover={setAutocompleteActiveIndex}
                  onSelect={applyAutocompleteSuggestion}
                  focusRingClass={focusRingClass}
                />
              )}
            </div>
          </div>
          {/* Pinned to the box's own top-right corner (not vertically
                centered over its full height) so it stays put in the same
                spot regardless of how many chip rows are wrapped below it —
                the alternative (a plain trailing flex item) would let it
                drift down to whatever row the input currently sits on,
                which is exactly the kind of "the close button moved" jump a
                user reaching for it wouldn't expect. */}
          <div className="absolute right-1.5 top-[5px] flex items-center gap-1">
            {isRemoteLoading ? (
              <SpinnerIcon className="w-4 h-4 animate-spin text-gray-400 dark:text-slate-400" />
            ) : query ? (
              <button
                type="button"
                onClick={() => {
                  pushUndoSnapshot(query);
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label={t("clearSearch")}
                className={`p-1 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded-full ${focusRingClass}`}
              >
                <CloseSolidIcon className="w-4 h-4" />
              </button>
            ) : null}
            <button
              ref={filterButtonRef}
              onClick={() => setIsFilterPanelOpen((prev) => !prev)}
              aria-label={t("filters")}
              aria-expanded={isFilterPanelOpen}
              className={`relative p-1 border rounded-lg duration-300 ${focusRingClass} ${
                isFilterPanelOpen || activeFilterCount > 0
                  ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
                  : "text-gray-400 dark:text-slate-400 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
              }`}
            >
              <FilterIcon className="w-3.5 h-3.5" />
              {activeFilterCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 min-w-[13px] h-[13px] px-[3px] flex items-center justify-center rounded-full text-[9px] font-semibold text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode}`}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>
            {/* Hidden while the filter panel is open — it sits directly
                above the panel's own Done/Reset footer, and having two
                different "leave" affordances stacked right on top of each
                other there read as visual clutter more than a real choice.
                Escape and clicking outside the panel still close it.
                Collapses its own width (rather than framer's `layout` prop
                on the filter button above, tried first) — `layout` FLIP-
                animates via a transform, and it measured this button as
                already at its final position within one frame, then spent
                the next ~450ms spring-correcting a separate ~4px wobble on
                top of that, which read as a snap-then-jitter rather than one
                clean move. Animating this element's own width to/from 0
                (the same overflow-hidden + AnimatePresence pattern already
                used for the chip-summary card in FilterPanel.jsx and the
                undo toast below) drives a real synchronous layout change
                every frame instead, so the filter button just reflows next
                to it for free — no projection math involved. */}
            <AnimatePresence initial={false}>
              {!isFilterPanelOpen && (
                <motion.div
                  key="close-search"
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: "auto", opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <button
                    onClick={onClose}
                    aria-label={t("close")}
                    className={`p-1 border border-gray-200 dark:border-slate-700 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 duration-300 rounded-lg ${focusRingClass}`}
                  >
                    <CloseSolidIcon className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </label>

        {/* Floats over the browse/results content below rather than
            pushing it down — see the click-outside and Escape handling
            above, and FilterPanel's own comment on why it carries its own
            opaque background now. layout: the search box above can grow
            (chip row wrapping onto extra lines) without any animation of
            its own, but since this panel is anchored to top: 100% of that
            box, its offset still changes when that happens — layout makes
            framer-motion glide this panel to the new position instead of
            snapping there in the same frame. */}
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
                onQueryChange={handleFilterPanelQueryChange}
                sources={filterableSources}
                selectedCalendarKeys={selectedCalendarKeys}
                onToggleCalendarKey={handleToggleCalendarKey}
                onClearCalendars={() => setSelectedCalendarKeys(null)}
                focusRingClass={focusRingClass}
                resultCount={topLevelResults.length}
                onClose={() => setIsFilterPanelOpen(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* A completed field:value token whose value isn't in that field's
          fixed vocabulary — buildChipPredicate silently treats it as "match
          everything" for that field (see its own comment), so without this
          a typo like time:mornign would just fail open with no feedback
          that the filter never actually applied. */}
      {visibleChipTypo && (
        <div className="flex items-center gap-2 mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-2.5 py-1.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertCircleIcon width={13} height={13} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            {t("unknownValueLabel")}{" "}
            <span className="font-semibold">
              {visibleChipTypo.field}:{visibleChipTypo.value}
            </span>
          </span>
          <button
            type="button"
            onClick={() => applyChipTypoFix(visibleChipTypo)}
            className={`shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 rounded ${focusRingClass}`}
          >
            {t("didYouMeanLabel")} {visibleChipTypo.suggestion}?
          </button>
          <button
            type="button"
            onClick={() => setDismissedChipTypoRaw(visibleChipTypo.raw)}
            aria-label={t("dismissLabel")}
            className={`shrink-0 p-0.5 text-amber-500 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 rounded-full ${focusRingClass}`}
          >
            <CloseSolidIcon className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Offered after any removal — a single chip's ×, Backspace-removes-
          last-chip, a filter toggled off in the panel, Escape's/Back's own
          clear-to-browse-page shortcut, the × button — since there's
          otherwise no way back for a filter that took real effort to build
          (see pushUndoSnapshot above for exactly what counts, and why it's
          a stack rather than a single slot: each Undo click/Ctrl+Z here
          only pops the *most recent* removal, so removing three chips one
          at a time and undoing three times brings each one back in
          reverse). Self-dismisses after a few seconds, or immediately once
          there's new content to protect instead. */}
      {/* Animated in/out (height + opacity) rather than plain conditional
          rendering — both its appearance (right after a removal) and its
          disappearance (the 6s self-dismiss, or handleUndoClear) used to be
          an instant pop/vanish that read as a layout glitch. overflow-hidden
          on the outer motion.div is what makes the "auto" height animatable
          at all; mt-2 stays on the inner div (rather than this one) so it
          collapses away as part of the height:0 exit instead of leaving a
          gap once the content itself has zero height. */}
      <AnimatePresence>
        {undoStack.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 mt-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-gray-600 dark:text-slate-300">
              {lastUndoReason === "nlConvert" ? (
                <SparkleIcon
                  width={13}
                  height={13}
                  className="shrink-0 text-gray-400 dark:text-slate-500"
                />
              ) : (
                <RefreshIcon
                  width={13}
                  height={13}
                  className="shrink-0 text-gray-400 dark:text-slate-500"
                />
              )}
              <span className="min-w-0 flex-1 truncate">
                {lastUndoReason === "nlConvert"
                  ? t("nlAutoConvertedLabel")
                  : trimmedQuery
                    ? t("filterRemovedLabel")
                    : t("queryClearedLabel")}
              </span>
              <button
                type="button"
                onClick={handleUndoClear}
                className={`shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 rounded ${focusRingClass}`}
              >
                {t("undoLabel")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. It's still
          click-focusable (so arrow-key scrolling after a click works), which
          without focus:outline-none paints the browser's plain default
          outline — a big blue box around the whole panel — any time a click
          lands on empty space here rather than one of the focusable rows/
          buttons inside; those already carry their own accent-colored focus
          ring via focusRingClass, so this container needs none of its own.
          onFocus (only reacting when the container itself, not a descendant,
          is the direct target) sends focus straight back to the input for
          the same reason: handleKeyDown's Enter branch only activates the
          highlighted row while the input itself is focused, so leaving focus
          stranded here after an empty-space click let ArrowUp/Down keep
          working (that branch doesn't check target) while Enter silently
          did nothing. */}
      <div
        className="flex-1 min-h-0 overflow-y-auto mt-3 space-y-4 focus:outline-none"
        tabIndex={-1}
        onFocus={(e) => {
          if (e.target === e.currentTarget) inputRef.current?.focus();
        }}
      >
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
                // will-change-transform promotes this to its own GPU
                // compositing layer — without it, a scrolled-under row
                // (each one already composited via its own framer-motion
                // opacity/transform animation) can paint above this sticky
                // element despite the lower z-index, a known browser
                // compositing-order quirk when a sticky element has no
                // transform/opacity of its own to be promoted by.
                <div className="sticky top-0 z-20 bg-white dark:bg-slate-900 will-change-transform">
                  <BackButton
                    accent
                    onClick={() => {
                      pushUndoSnapshot(query);
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                  />
                </div>
              )}

              {/* Per-calendar status for the current query. Stays mounted for
                the whole query (not just while isRemoteLoading is true) so
                each account/calendar's final count is still visible once
                the search has finished, not just while it's in flight.
                Only relevant to the top-level results — hidden once drilled
                into a series' occurrence list, which is just that list. */}
              {!openSeries && searchSources.length > 0 && (
                <SearchProgressPanel
                  sources={searchSources}
                  onRetry={handleRetryFailedSources}
                  googleEmail={googleEmail}
                  outlookEmail={outlookEmail}
                  zoomEmail={zoomEmail}
                />
              )}
              {!openSeries && isRemoteLoading && searchResults.length > 0 && (
                <SectionTitle>
                  {t("resultsSoFar")} ({searchResults.length})
                </SectionTitle>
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
                      this well past one screen. will-change-transform: see
                      the matching comment on the top-level back button. */}
                      <div className="sticky top-0 z-20 flex items-center gap-2 bg-white dark:bg-slate-900 will-change-transform">
                        <BackButton
                          accent
                          onClick={() => {
                            setOpenSeries(null);
                            inputRef.current?.focus();
                          }}
                        />
                        <span
                          title={openSeries.summary}
                          className="text-sm text-gray-700 dark:text-slate-50 whitespace-nowrap overflow-hidden text-ellipsis"
                        >
                          {openSeries.summary || t("noTitle")}
                        </span>
                      </div>

                      {groupedSeriesOccurrences.map((group) => (
                        <div key={group.key} className="space-y-1">
                          <SectionTitle accent>{group.label}</SectionTitle>
                          <div className="space-y-0.5">
                            {group.items.map(({ event, index }) =>
                              renderEventRow(event, index),
                            )}
                          </div>
                        </div>
                      ))}

                      {/* No occurrence has turned up in any window loaded so far
                      (e.g. an annual event whose next date is further out
                      than the initial 6 months) — nudge toward the button
                      below instead of leaving the list looking just blank. */}
                      {groupedSeriesOccurrences.length === 0 &&
                        !isLoadingMore && (
                          <p className="text-center text-xs text-gray-400 dark:text-slate-400">
                            {t("noOccurrencesInRange")}
                          </p>
                        )}

                      <button
                        onClick={handleShowMoreMonths}
                        disabled={isLoadingMore}
                        className={`w-full flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 disabled:opacity-60 ${focusRingClass}`}
                      >
                        {isLoadingMore && (
                          <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />
                        )}
                        {isLoadingMore ? t("loadingMore") : t("showNextMonths")}
                      </button>
                      {groupedSeriesOccurrences.length > 0 &&
                        showNoMoreMonthsMessage && (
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
                          <SectionTitle accent>
                            {group.labelKey ? t(group.labelKey) : group.label}
                            {group.labelKey === "today" && group.label
                              ? ` · ${group.label}`
                              : ""}
                          </SectionTitle>
                          <div className="space-y-0.5">
                            {group.items.map(({ item, index }) =>
                              item.kind === "series" ? (
                                <SearchEventRow
                                  key={item.seriesKey}
                                  event={item.event}
                                  query={trimmedQuery}
                                  isActive={index === activeIndex}
                                  isPast={isSearchResultPast(item.event)}
                                  seriesCount={item.count}
                                  onSelect={() => handleActivateItem(item)}
                                  rowRef={
                                    index === activeIndex ? activeRowRef : null
                                  }
                                />
                              ) : (
                                renderEventRow(item.event, index)
                              ),
                            )}
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              ) : isRemoteLoading ? (
                // The progress panel above only shows a compact "Searching…"
                // header while a search is in flight (no per-calendar
                // breakdown — see SearchProgressPanel) — these skeleton rows
                // are what actually communicates "results are coming" until
                // the first ones land.
                <div className="space-y-0.5">
                  {Array.from({ length: SKELETON_ROW_COUNT }).map(
                    (_, index) => (
                      <SearchEventRowSkeleton key={index} />
                    ),
                  )}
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
          ) : showBrowseSection ? (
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
                  {QUICK_FILTERS.map(
                    ({
                      labelKey,
                      query: filterQuery,
                      Icon,
                      isPrimary,
                      iconColorClass,
                    }) => (
                      <button
                        key={labelKey}
                        onClick={() => applyQuickQuery(filterQuery)}
                        className={`flex items-center gap-1.5 text-[11px] font-medium px-2 py-1.5 rounded-xl border whitespace-nowrap ${focusRingClass} ${
                          isPrimary
                            ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${QUICK_FILTER_ACCENT_INTERACTIVE[accentColor]}`
                            : "border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <Icon
                          width={14}
                          height={14}
                          className={`shrink-0 ${isPrimary ? "" : iconColorClass}`}
                        />
                        <span>{t(labelKey)}</span>
                      </button>
                    ),
                  )}
                </div>
              </div>

              {recentSearches.length > 0 && (
                <div className="space-y-1">
                  <SectionTitle
                    action={
                      <button
                        onClick={() => setRecentSearches(clearRecentSearches())}
                        className={`text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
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
                          className={`flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg ${focusRingClass}`}
                        >
                          <TimeClockOutlinedIcon
                            width={14}
                            height={14}
                            className="shrink-0 text-gray-400 dark:text-slate-400"
                          />
                          <span className="text-xs text-gray-600 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis">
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
                    {suggestions.map(({ title, provider }, index) => (
                      <button
                        key={title}
                        onClick={() => applyQuickQuery(title)}
                        className={`flex items-center gap-1.5 max-w-full text-[11px] px-2 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                      >
                        {index === 0 ? (
                          <SparkleIcon
                            width={13}
                            height={13}
                            className="shrink-0 text-amber-500 dark:text-amber-400"
                          />
                        ) : provider === "outlook" ? (
                          <OutlookIcon
                            width={13}
                            height={13}
                            className="shrink-0"
                          />
                        ) : provider === "zoom" ? (
                          <ZoomIcon
                            width={13}
                            height={13}
                            className="shrink-0"
                          />
                        ) : (
                          <GoogleMeetIcon
                            width={13}
                            height={13}
                            className="shrink-0"
                          />
                        )}
                        <span className="whitespace-nowrap overflow-hidden text-ellipsis">
                          {title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <SectionTitle>{t("upcomingEvents")}</SectionTitle>
                {upcomingEvents.length ? (
                  <div className="space-y-0.5">
                    {upcomingEvents.map((event, index) =>
                      renderEventRow(event, index),
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 dark:text-slate-400 px-2.5 py-1">
                    {t("noUpcomingEvents")}
                  </p>
                )}
              </div>
            </motion.div>
          ) : null}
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
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    confirmedEventList: state.events.confirmedEventList,
    currentMonth: state.calendar.month,
    currentYear: state.calendar.year,
    isGoogleSignedIn: state.user.isSignedIn,
    googleEmail: state.user.profile?.email,
    googleCalendarList: state.calendars.list,
    googleCalendarEnabledIds: state.calendars.enabledIds,
    isOutlookSignedIn: state.outlookUser.isSignedIn,
    outlookEmail: state.outlookUser.profile?.email,
    outlookCalendarList: state.outlookCalendars.list,
    outlookCalendarEnabledIds: state.outlookCalendars.enabledIds,
    isZoomSignedIn: state.zoomUser.isSignedIn,
    zoomEmail: state.zoomUser.profile?.email,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapDispatchToProps)(SearchPage);
