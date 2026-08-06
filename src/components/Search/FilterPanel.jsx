import React, { useContext, useEffect, useMemo, useRef, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import AttendeeOutlineIcon from "../../assets/icons/AttendeeOutlineIcon";
import CalendarCheckIcon from "../../assets/icons/CalendarCheckIcon";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import CalendarSecondaryIcon from "../../assets/icons/CalendarSecondaryIcon";
import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import FileIcon from "../../assets/icons/FileIcon";
import GlobeOutlineIcon from "../../assets/icons/GlobeOutlineIcon";
import GmailIcon from "../../assets/icons/GmailIcon";
import MapPinIcon from "../../assets/icons/MapPinIcon";
import MoonIcon from "../../assets/icons/MoonIcon";
import NextChevron from "../../assets/icons/NextChevron";
import OrganizerIcon from "../../assets/icons/OrganizerIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import PaperclipIcon from "../../assets/icons/PaperclipIcon";
import QuestionMark from "../../assets/icons/QuestionMark";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import SearchIcon from "../../assets/icons/SearchIcon";
import SunIcon from "../../assets/icons/SunIcon";
import SunriseIcon from "../../assets/icons/SunriseIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraOutlineIcon from "../../assets/icons/VideoCameraOutlineIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import { bgColor, borderColor, subtleBgColor, textColor } from "../../color";
import { getCalendarDisplayName } from "../../hooks/useCalendarInfo";
import { useTranslation } from "../../i18n";
import DateRangeCalendar from "./DateRangeCalendar";
import {
  buildCustomDateRangeValue,
  DATE_FILTER_OPTIONS,
  DESCRIPTION_FILTER_OPTIONS,
  DURATION_FILTER_OPTIONS,
  EVENT_STATUS_FILTER_OPTIONS,
  EVENT_TYPE_FILTER_OPTIONS,
  FILETYPE_FILTER_OPTIONS,
  LOCATION_FILTER_OPTIONS,
  ORGANIZER_FILTER_OPTIONS,
  parseCustomDateRangeValue,
  parseSearchQuery,
  PAST_DATE_FILTER_OPTIONS,
  RECURRING_FILTER_OPTIONS,
  removeQueryToken,
  RSVP_STATUS_FILTER_OPTIONS,
  SIZE_FILTER_OPTIONS,
  TIME_OF_DAY_FILTER_OPTIONS,
  VIDEO_PLATFORM_FILTER_OPTIONS,
} from "./searchUtils";

// A field this panel drives (when:/has:/attendee:/from:) only ever carries
// one active chip at a time — picking a new value (or the active one again,
// to turn it off) replaces whatever chip of that field is already in the
// query rather than piling up duplicates the way freely typed text could.
const setSingleChip = (query, field, rawValue, chipsOfField) => {
  let next = query;
  chipsOfField.forEach((chip) => {
    next = removeQueryToken(next, chip.raw);
  });

  if (rawValue) {
    const needsQuotes = /[\s,]/.test(rawValue);
    const token = `${field}:${needsQuotes ? `"${rawValue}"` : rawValue}`;
    next = next ? `${next} ${token}` : token;
  }

  return next;
};

// The five groupings the panel's content is split into — replaces the old
// single long-scrolling list of sections with a tab per topic so the panel
// stays a fixed, compact height (see the tab row and activeTab-gated blocks
// further down). `id` is tracked as the active tab directly (rather than the
// translated label text), so switching language mid-session can't desync it.
const FILTER_TABS = [
  { id: "time", labelKey: "filterTabTime" },
  { id: "meeting", labelKey: "filterTabMeeting" },
  { id: "people", labelKey: "filterTabPeople" },
  { id: "status", labelKey: "filterTabStatus" },
  { id: "more", labelKey: "filterTabMore" },
];

// A 6th tab, only shown once there's enough active filters (see
// REVIEW_TAB_THRESHOLD below) that reviewing them one-by-one across the
// other five tabs would be tedious — a flat summary list is faster to scan
// than re-visiting every tab, and each row jumps straight back to the tab
// that owns it (see handleReviewRowClick).
const REVIEW_TAB = { id: "review", labelKey: "filterTabReview" };
const REVIEW_TAB_THRESHOLD = 3;
// How many rows show before the list collapses behind "+N more filters" —
// matches the reference design's example (4 chips + 1 more visible, rest
// hidden).
const REVIEW_VISIBLE_ROW_COUNT = 5;

// Each option's icon keeps its own fixed color regardless of selection —
// same convention the browse page's QUICK_FILTERS already uses (see
// index.jsx) — so a row of buttons reads as a set of distinct, memorable
// glyphs rather than turning uniformly gray/accent on state changes.
// Selection itself is communicated by the button's border/background, not
// by recoloring the icon.
const FilterToggleButton = ({ Icon, iconColorClass, label, isActive, onClick, focusRingClass }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-lg border whitespace-nowrap ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
          : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      {Icon && <Icon width={12} height={12} className={`shrink-0 ${iconColorClass || ""}`} />}
      {label}
    </button>
  );
};

// Icon + fixed color per option, one map per filter row — UI-only concern,
// so these live here rather than in the plain-data options lists in
// searchUtils.js. Colors mostly mirror QUICK_FILTERS' own choices
// (index.jsx) for the options they share (today/tomorrow/this week/next
// week, meetings, attachments), so the same concept reads as the same color
// in both the browse page and this panel.
const DATE_RANGE_ICONS = {
  today: { Icon: CalendarCheckIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  tomorrow: { Icon: SunIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  "this-week": { Icon: CalendarSecondaryIcon, colorClass: "text-violet-500 dark:text-violet-400" },
  "next-week": { Icon: CalendarIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
};

const PAST_DATE_ICONS = {
  yesterday: { Icon: CalendarSecondaryIcon, colorClass: "text-cyan-500 dark:text-cyan-400" },
  "last-week": { Icon: CalendarIcon, colorClass: "text-sky-500 dark:text-sky-400" },
  "last-30-days": { Icon: TimeClockOutlinedIcon, colorClass: "text-teal-500 dark:text-teal-400" },
};

const EVENT_TYPE_ICONS = {
  attendees: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
  meeting: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  attachments: { Icon: PaperclipIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

const DURATION_ICONS = {
  "under-30": { Icon: TimeClockOutlinedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  "30-60": { Icon: TimeClockOutlinedIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  "over-60": { Icon: TimeClockOutlinedIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  "all-day": { Icon: CalendarIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
};

// One icon + color per time-of-day bucket (see TIME_OF_DAY_FILTER_OPTIONS
// in searchUtils.js).
const TIME_OF_DAY_ICONS = {
  morning: { Icon: SunriseIcon, colorClass: "text-orange-500 dark:text-orange-400" },
  afternoon: { Icon: SunIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  evening: { Icon: MoonIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
  "all-day": { Icon: CalendarIcon, colorClass: "text-teal-500 dark:text-teal-400" },
};
const ANY_TIME_ICON = { Icon: TimeClockOutlinedIcon, colorClass: "text-gray-400 dark:text-slate-400" };

// My own RSVP on an event vs. the event's own status (see rsvp:/status: in
// searchUtils.js) — deliberately distinct icon sets even though a couple of
// values share a name (both have a "Tentative"), so the two rows don't read
// as duplicates of each other at a glance.
const RSVP_STATUS_ICONS = {
  accepted: { Icon: CheckedRoundedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  declined: { Icon: CloseSolidIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  tentative: { Icon: QuestionMark, colorClass: "text-amber-500 dark:text-amber-400" },
  "needs-action": { Icon: TimeClockOutlinedIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

const EVENT_STATUS_ICONS = {
  confirmed: { Icon: CheckedRoundedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  tentative: { Icon: QuestionMark, colorClass: "text-amber-500 dark:text-amber-400" },
  cancelled: { Icon: AlertCircleIcon, colorClass: "text-rose-500 dark:text-rose-400" },
};

const RECURRING_ICONS = {
  yes: { Icon: RefreshIcon, colorClass: "text-violet-500 dark:text-violet-400" },
  no: { Icon: CalendarIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

// Same icon for all three — a bucketed count rather than distinct concepts
// (compare Duration's TimeClockOutlinedIcon reused across its buckets) —
// differentiated by color alone, cool-to-warm as the group gets bigger.
const SIZE_ICONS = {
  solo: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
  "one-on-one": { Icon: AttendeeOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  group: { Icon: AttendeeOutlineIcon, colorClass: "text-violet-500 dark:text-violet-400" },
};

const PLATFORM_ICONS = {
  "google-meet": { Icon: VideoCameraOutlineIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  teams: { Icon: VideoCameraOutlineIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
  zoom: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
};

const LOCATION_ICONS = {
  physical: { Icon: MapPinIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  virtual: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  none: { Icon: MapPinIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

const ORGANIZER_ICONS = {
  me: { Icon: OrganizerIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  others: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

const DESCRIPTION_ICONS = {
  yes: { Icon: FileIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  no: { Icon: FileIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

const FILETYPE_ICONS = {
  docs: { Icon: FileIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  slides: { Icon: FileIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  pdf: { Icon: FileIcon, colorClass: "text-rose-500 dark:text-rose-400" },
};

// Idle-state background for the small set of standalone toggles that read
// as info cards rather than plain options (Conflicts/Awaiting responses) —
// applied only while inactive so the existing accent-colored selected state
// (shared with every other button in the panel) still communicates
// "on" unambiguously.
const TONE_IDLE_CLASSES = {
  amber:
    "border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30",
  orange:
    "border-orange-200 dark:border-orange-900/60 bg-orange-50/70 dark:bg-orange-950/20 hover:bg-orange-50 dark:hover:bg-orange-950/30",
};

// Larger, icon+helper-text variant of FilterToggleButton, used for the Time
// of day row (extra context on the exact hour range) and the standalone
// "Awaiting responses"/"Conflicts"/"External attendees" toggles (extra
// context on what they actually check) — both need more than a single-line
// label to read unambiguously, unlike e.g. "Meetings" or "This week"
// elsewhere in the panel.
const TimeOfDayButton = ({
  Icon,
  iconColorClass,
  label,
  helperText,
  isActive,
  onClick,
  focusRingClass,
  fullWidth,
  tone,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left ${
        fullWidth ? "w-full" : ""
      } ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
          : tone
            ? TONE_IDLE_CLASSES[tone]
            : "border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      <Icon width={14} height={14} className={`shrink-0 ${iconColorClass}`} />
      <span className="min-w-0 flex flex-col leading-tight">
        <span
          className={`text-[11px] font-medium truncate ${
            isActive
              ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
              : "text-gray-700 dark:text-slate-200"
          }`}
        >
          {label}
        </span>
        {helperText && (
          <span className="text-[10px] text-gray-400 dark:text-slate-500 truncate">
            {helperText}
          </span>
        )}
      </span>
    </button>
  );
};

// Filter UI on top of the same query string the search input already
// understands: every control here just adds/replaces/removes one of the
// when:/has:/attendee:/from: operator chips searchUtils.js recognizes, so
// typed queries and panel-driven ones stay a single source of truth (the
// chip row under the input, and the highlighted syntax inside it, reflect
// panel picks exactly the same way they'd reflect hand-typed ones).
// Calendar-source selection is the one exception — which calendars to
// search isn't a text-searchable event property, so it's tracked as
// separate state in the parent (selectedCalendarKeys) instead of a chip.
//
// Content is split across five tabs (Time/Meeting/People/Status/More,
// FILTER_TABS above) instead of one long scrolling list, so the popover
// stays a fixed height regardless of how many filters exist — see
// activeTab below and its gated blocks in the render.
const FilterPanel = ({
  query,
  onQueryChange,
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onClearCalendars,
  focusRingClass,
  resultCount,
  onClose,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [activeTab, setActiveTab] = useState("time");
  const [reviewExpanded, setReviewExpanded] = useState(false);

  // Fixed height (max-h-[65vh]) plus a bunch of per-tab content of varying
  // length means the active tab's own body is often taller than the space
  // available for it, scrolling internally — with nothing else on screen
  // hinting that (no visible scrollbar on most trackpads/touch devices, and
  // the content just stops at a hard edge that looks the same whether
  // there's more below or not). These two track whether there's currently
  // more content hidden above/below the visible scroll window, to fade in
  // a gradient at that edge as the one honest signal: "space cut off here,
  // keep scrolling."
  const [showTopScrollShadow, setShowTopScrollShadow] = useState(false);
  const [showBottomScrollShadow, setShowBottomScrollShadow] = useState(false);
  const scrollContentRef = useRef(null);

  const updateScrollShadows = () => {
    const el = scrollContentRef.current;
    if (!el) return;
    setShowTopScrollShadow(el.scrollTop > 1);
    setShowBottomScrollShadow(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  };

  useEffect(() => {
    const el = scrollContentRef.current;
    if (!el) return;
    // A tab switch swaps in entirely different content — start scrolled to
    // the top rather than carrying over the previous tab's scroll offset,
    // and recompute since whether the new content overflows at all can
    // differ from the last tab's. The ResizeObserver catches every other
    // reason the content's rendered height can change without switching
    // tabs (the Review tab's "+N more filters" expanding, the custom date
    // range's picker popover appearing, ...) without needing to hook each
    // of those individually.
    el.scrollTop = 0;
    updateScrollShadows();
    const observer = new ResizeObserver(updateScrollShadows);
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const { chips } = useMemo(() => parseSearchQuery(query), [query]);
  const whenChip = chips.find((chip) => chip.field === "when");
  const hasChip = chips.find((chip) => chip.field === "has");
  const timeChip = chips.find((chip) => chip.field === "time");
  const durationChip = chips.find((chip) => chip.field === "duration");
  const rsvpChip = chips.find((chip) => chip.field === "rsvp");
  const statusChip = chips.find((chip) => chip.field === "status");
  const awaitingChip = chips.find((chip) => chip.field === "awaiting");
  const recurringChip = chips.find((chip) => chip.field === "recurring");
  const sizeChip = chips.find((chip) => chip.field === "size");
  const platformChip = chips.find((chip) => chip.field === "platform");
  const locationChip = chips.find((chip) => chip.field === "location");
  const conflictsChip = chips.find((chip) => chip.field === "conflicts");
  const organizerChip = chips.find((chip) => chip.field === "organizer");
  const externalChip = chips.find((chip) => chip.field === "external");
  const descriptionChip = chips.find((chip) => chip.field === "description");
  const filetypeChip = chips.find((chip) => chip.field === "filetype");

  const attendeeChips = chips.filter(
    (chip) => chip.field === "attendee" || chip.field === "attendees"
  );
  const fromChips = chips.filter((chip) => chip.field === "from");
  const attendeeChip = attendeeChips[0];
  const fromChip = fromChips[0];

  // These two stay locally controlled while the user is mid-edit, and only
  // resync from the query once the *committed* chip value itself changes
  // (e.g. cleared via the chip row's own "x", or via "Clear filters") —
  // otherwise every keystroke here would fight to overwrite itself.
  const [attendeeInput, setAttendeeInput] = useState(attendeeChip?.value || "");
  const [organizerInput, setOrganizerInput] = useState(fromChip?.value || "");
  // Same idea, but sourced from the when: chip's custom-range encoding
  // rather than its raw value directly — see parseCustomDateRangeValue.
  const activeCustomRange = whenChip ? parseCustomDateRangeValue(whenChip.value) : null;
  const [customFrom, setCustomFrom] = useState(activeCustomRange?.from || "");
  const [customTo, setCustomTo] = useState(activeCustomRange?.to || "");

  useEffect(() => {
    setAttendeeInput(attendeeChip?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendeeChip?.value]);
  useEffect(() => {
    setOrganizerInput(fromChip?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromChip?.value]);
  useEffect(() => {
    const range = whenChip ? parseCustomDateRangeValue(whenChip.value) : null;
    setCustomFrom(range?.from || "");
    setCustomTo(range?.to || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [whenChip?.value]);

  const applyWhen = (id) => {
    onQueryChange(
      setSingleChip(query, "when", whenChip?.value === id ? "" : id, whenChip ? [whenChip] : [])
    );
  };

  const applyEventType = (id) => {
    onQueryChange(
      setSingleChip(query, "has", hasChip?.value === id ? "" : id, hasChip ? [hasChip] : [])
    );
  };

  const applyTimeOfDay = (id) => {
    onQueryChange(
      setSingleChip(query, "time", timeChip?.value === id ? "" : id, timeChip ? [timeChip] : [])
    );
  };

  // "Any time" is the implicit default (no time: chip at all) rather than a
  // value of its own — shown as its own button so clearing the filter is as
  // discoverable as picking one, instead of relying on re-clicking whichever
  // bucket is already active.
  const clearTimeOfDay = () => {
    if (!timeChip) return;
    onQueryChange(setSingleChip(query, "time", "", [timeChip]));
  };

  const applyDuration = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "duration",
        durationChip?.value === id ? "" : id,
        durationChip ? [durationChip] : []
      )
    );
  };

  const applyRsvpStatus = (id) => {
    onQueryChange(
      setSingleChip(query, "rsvp", rsvpChip?.value === id ? "" : id, rsvpChip ? [rsvpChip] : [])
    );
  };

  const applyEventStatus = (id) => {
    onQueryChange(
      setSingleChip(query, "status", statusChip?.value === id ? "" : id, statusChip ? [statusChip] : [])
    );
  };

  const toggleAwaitingResponses = () => {
    onQueryChange(
      setSingleChip(query, "awaiting", awaitingChip ? "" : "true", awaitingChip ? [awaitingChip] : [])
    );
  };

  const applyRecurring = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "recurring",
        recurringChip?.value === id ? "" : id,
        recurringChip ? [recurringChip] : []
      )
    );
  };

  const applySize = (id) => {
    onQueryChange(
      setSingleChip(query, "size", sizeChip?.value === id ? "" : id, sizeChip ? [sizeChip] : [])
    );
  };

  const applyPlatform = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "platform",
        platformChip?.value === id ? "" : id,
        platformChip ? [platformChip] : []
      )
    );
  };

  const applyLocation = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "location",
        locationChip?.value === id ? "" : id,
        locationChip ? [locationChip] : []
      )
    );
  };

  const toggleConflicts = () => {
    onQueryChange(
      setSingleChip(query, "conflicts", conflictsChip ? "" : "true", conflictsChip ? [conflictsChip] : [])
    );
  };

  const applyOrganizer = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "organizer",
        organizerChip?.value === id ? "" : id,
        organizerChip ? [organizerChip] : []
      )
    );
  };

  const toggleExternalAttendees = () => {
    onQueryChange(
      setSingleChip(query, "external", externalChip ? "" : "true", externalChip ? [externalChip] : [])
    );
  };

  const applyDescription = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "description",
        descriptionChip?.value === id ? "" : id,
        descriptionChip ? [descriptionChip] : []
      )
    );
  };

  const applyFiletype = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "filetype",
        filetypeChip?.value === id ? "" : id,
        filetypeChip ? [filetypeChip] : []
      )
    );
  };

  const commitAttendee = () => {
    const value = attendeeInput.trim();
    if (value === (attendeeChip?.value || "")) return;
    onQueryChange(setSingleChip(query, "attendee", value, attendeeChips));
  };

  const commitOrganizer = () => {
    const value = organizerInput.trim();
    if (value === (fromChip?.value || "")) return;
    onQueryChange(setSingleChip(query, "from", value, fromChips));
  };

  // Shares the `when:` field with the Date range/Past events preset buttons
  // above — applying a custom range clears whichever preset (if any) was
  // active, and vice versa, since only one date range can drive a search.
  const applyCustomRange = () => {
    if (!customFrom || !customTo) return;
    onQueryChange(
      setSingleChip(
        query,
        "when",
        buildCustomDateRangeValue(customFrom, customTo),
        whenChip ? [whenChip] : []
      )
    );
  };

  const clearCustomRange = () => {
    onQueryChange(setSingleChip(query, "when", "", whenChip ? [whenChip] : []));
  };

  const findOptionLabel = (options, id) => {
    const match = options.find((option) => option.id === id);
    return match ? t(match.labelKey) : id;
  };

  // One row per active filter, in the same Time → Meeting → People → Status
  // → More order as the tabs themselves. This doubles as both the Review
  // tab's content (see REVIEW_TAB/REVIEW_TAB_THRESHOLD above) and the
  // authoritative "how many filters are active" count — a plain array built
  // fresh each render rather than a memo, since every input is already a
  // cheap local derived value (chips parsed from `query` above).
  const reviewRows = [];
  if (whenChip) {
    const customRange = parseCustomDateRangeValue(whenChip.value);
    reviewRows.push({
      key: "when",
      tabId: "time",
      Icon:
        (DATE_RANGE_ICONS[whenChip.value] || PAST_DATE_ICONS[whenChip.value] || DATE_RANGE_ICONS.today)
          .Icon,
      label: t("reviewLabelDate"),
      value: customRange
        ? `${customRange.from} – ${customRange.to}`
        : findOptionLabel([...DATE_FILTER_OPTIONS, ...PAST_DATE_FILTER_OPTIONS], whenChip.value),
    });
  }
  if (timeChip) {
    const option = TIME_OF_DAY_FILTER_OPTIONS.find((o) => o.id === timeChip.value);
    reviewRows.push({
      key: "time",
      tabId: "time",
      Icon: TIME_OF_DAY_ICONS[timeChip.value]?.Icon || TimeClockOutlinedIcon,
      label: t("timeOfDay"),
      value: option ? `${t(option.labelKey)} (${t(option.helperKey)})` : timeChip.value,
    });
  }
  if (durationChip) {
    reviewRows.push({
      key: "duration",
      tabId: "time",
      Icon: DURATION_ICONS[durationChip.value]?.Icon || TimeClockOutlinedIcon,
      label: t("durationLabel"),
      value: findOptionLabel(DURATION_FILTER_OPTIONS, durationChip.value),
    });
  }
  if (platformChip) {
    reviewRows.push({
      key: "platform",
      tabId: "meeting",
      Icon: PLATFORM_ICONS[platformChip.value]?.Icon || VideoCameraOutlineIcon,
      label: t("platformLabel"),
      value: findOptionLabel(VIDEO_PLATFORM_FILTER_OPTIONS, platformChip.value),
    });
  }
  if (locationChip) {
    reviewRows.push({
      key: "location",
      tabId: "meeting",
      Icon: LOCATION_ICONS[locationChip.value]?.Icon || MapPinIcon,
      label: t("locationLabel"),
      value: findOptionLabel(LOCATION_FILTER_OPTIONS, locationChip.value),
    });
  }
  if (hasChip) {
    reviewRows.push({
      key: "has",
      tabId: "meeting",
      Icon: EVENT_TYPE_ICONS[hasChip.value]?.Icon || VideoCameraOutlineIcon,
      label: t("eventType"),
      value: findOptionLabel(EVENT_TYPE_FILTER_OPTIONS, hasChip.value),
    });
  }
  if (recurringChip) {
    reviewRows.push({
      key: "recurring",
      tabId: "meeting",
      Icon: RECURRING_ICONS[recurringChip.value]?.Icon || RefreshIcon,
      label: t("recurringLabel"),
      value: findOptionLabel(RECURRING_FILTER_OPTIONS, recurringChip.value),
    });
  }
  if (conflictsChip) {
    reviewRows.push({
      key: "conflicts",
      tabId: "meeting",
      Icon: AlertCircleIcon,
      label: t("conflicts"),
      value: t("reviewFilterOn"),
    });
  }
  if (awaitingChip) {
    reviewRows.push({
      key: "awaiting",
      tabId: "meeting",
      Icon: OrganizerIcon,
      label: t("awaitingResponses"),
      value: t("reviewFilterOn"),
    });
  }
  if (organizerChip) {
    reviewRows.push({
      key: "organizer",
      tabId: "people",
      Icon: ORGANIZER_ICONS[organizerChip.value]?.Icon || OrganizerIcon,
      label: t("hostedByLabel"),
      value: findOptionLabel(ORGANIZER_FILTER_OPTIONS, organizerChip.value),
    });
  }
  if (attendeeChip) {
    reviewRows.push({
      key: "attendee",
      tabId: "people",
      Icon: AttendeeOutlineIcon,
      label: t("attendeeFilterLabel"),
      value: attendeeChip.value,
    });
  }
  if (fromChip) {
    reviewRows.push({
      key: "from",
      tabId: "people",
      Icon: OrganizerIcon,
      label: t("organizerFilterLabel"),
      value: fromChip.value,
    });
  }
  if (sizeChip) {
    reviewRows.push({
      key: "size",
      tabId: "people",
      Icon: SIZE_ICONS[sizeChip.value]?.Icon || AttendeeOutlineIcon,
      label: t("reviewLabelParticipants"),
      value: findOptionLabel(SIZE_FILTER_OPTIONS, sizeChip.value),
    });
  }
  if (externalChip) {
    reviewRows.push({
      key: "external",
      tabId: "people",
      Icon: GlobeOutlineIcon,
      label: t("externalAttendees"),
      value: t("reviewFilterOn"),
    });
  }
  if (rsvpChip) {
    reviewRows.push({
      key: "rsvp",
      tabId: "status",
      Icon: RSVP_STATUS_ICONS[rsvpChip.value]?.Icon || CheckedRoundedIcon,
      label: t("reviewLabelRsvp"),
      value: findOptionLabel(RSVP_STATUS_FILTER_OPTIONS, rsvpChip.value),
    });
  }
  if (statusChip) {
    reviewRows.push({
      key: "status",
      tabId: "status",
      Icon: EVENT_STATUS_ICONS[statusChip.value]?.Icon || CheckedRoundedIcon,
      label: t("eventStatusLabel"),
      value: findOptionLabel(EVENT_STATUS_FILTER_OPTIONS, statusChip.value),
    });
  }
  if (descriptionChip) {
    reviewRows.push({
      key: "description",
      tabId: "more",
      Icon: DESCRIPTION_ICONS[descriptionChip.value]?.Icon || FileIcon,
      label: t("descriptionLabel"),
      value: findOptionLabel(DESCRIPTION_FILTER_OPTIONS, descriptionChip.value),
    });
  }
  if (filetypeChip) {
    reviewRows.push({
      key: "filetype",
      tabId: "more",
      Icon: FILETYPE_ICONS[filetypeChip.value]?.Icon || FileIcon,
      label: t("attachmentTypeLabel"),
      value: findOptionLabel(FILETYPE_FILTER_OPTIONS, filetypeChip.value),
    });
  }
  if (selectedCalendarKeys !== null) {
    reviewRows.push({
      key: "calendars",
      tabId: "more",
      Icon: CalendarIcon,
      label: t("calendarsFilterLabel"),
      value: `${selectedCalendarKeys.size}`,
    });
  }

  const hasActiveFilters = reviewRows.length > 0;
  const showReviewTab = reviewRows.length > REVIEW_TAB_THRESHOLD;
  const visibleTabs = showReviewTab ? [...FILTER_TABS, REVIEW_TAB] : FILTER_TABS;
  const visibleReviewRows = reviewExpanded ? reviewRows : reviewRows.slice(0, REVIEW_VISIBLE_ROW_COUNT);
  const hiddenReviewRowCount = reviewRows.length - visibleReviewRows.length;

  // The Review tab can disappear mid-session (e.g. its own Reset button
  // clears everything below the threshold) — bounce back to Time rather
  // than leaving activeTab pointing at a tab button that's no longer
  // rendered.
  useEffect(() => {
    if (activeTab === "review" && !showReviewTab) {
      setActiveTab("time");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, showReviewTab]);

  const handleClearFilters = () => {
    const { text } = parseSearchQuery(query);
    onQueryChange(text);
    onClearCalendars();
  };

  return (
    // Renders as a floating popover (see index.jsx, which positions this
    // absolutely below the search header) rather than pushing the page's own
    // content down — so it needs an opaque background of its own. The chip
    // row and tab bar stay put while only the active tab's content scrolls
    // (min-h-0 on that child is what lets flex actually clamp it instead of
    // growing to fit), and the footer stays pinned below all of it — so the
    // panel's overall height is bounded the same way in both the fixed-height
    // popup and the full-height side panel (vh scales with either). Square
    // top corners and no top border, unlike every other edge — this always
    // sits flush against the search box's own (squared-off-on-the-bottom-
    // while-this-is-open) bottom edge, so the two read as one continuous
    // card split by a single border line rather than two separate ones with
    // a gap between them.
    <div className="rounded-b-xl border border-t-0 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg flex flex-col max-h-[65vh] overflow-hidden">
      {/* The chips themselves are already visible inline in the search box
          right above this panel (see index.jsx) — repeating them here too
          was pure duplication, and each pill already carries its own
          remove button up there. The status card below is just confirming
          the two are the same query, with the count doubling as an implicit
          "how many" a user would otherwise have to count chips for; the
          heading/Clear all row above it is the one thing from the old chip
          row worth keeping — a quick way to drop every filter at once
          without scrolling down to the footer's Reset button. */}
      {/* Animated in/out (height + opacity) rather than just conditionally
          rendered — chips.length dropping to 0 (Clear all, or the last chip
          removed some other way) used to make this whole section vanish
          instantly, which read as a layout glitch rather than a deliberate
          state change. overflow-hidden on the outer motion.div is what
          makes an "auto" height animatable at all; the padding lives on the
          inner div instead of here so it doesn't fight the height:0 collapse
          (padding on the animating element itself would still show as a gap
          when the content height hits 0). */}
      <AnimatePresence initial={false}>
        {chips.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="shrink-0 overflow-hidden"
          >
            <div className="px-3 pt-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide">
                  {t("filtersAppliedHeading")}
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className={`text-[11px] font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
                >
                  {t("clearAll")}
                </button>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-gray-50 dark:bg-slate-800 p-2.5">
                <CheckedRoundedIcon
                  width={16}
                  height={16}
                  className="shrink-0 mt-0.5 text-emerald-500 dark:text-emerald-400"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-700 dark:text-slate-200">
                    {chips.length} {t("filtersAppliedLabel")}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    {t("filtersReflectedInSearchLabel")}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="shrink-0 px-3 pt-3">
        {/* A bespoke pill row rather than the shared Tab component (see
            CalendarTabSection/Tab.jsx): that component's label span is
            deliberately `w-max` so it never clips mid-word, which is fine
            when there's room to spare (Settings' 2-3 tabs) but fitting five
            tabs in this popover's ~320px content width needs every tab to
            actually shrink and truncate instead. */}
        <div className="w-full p-[3px] h-9 bg-gray-50 dark:bg-slate-800 rounded-lg shadow-inner flex gap-0.5">
          {visibleTabs.map(({ id, labelKey }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative z-0 flex-1 min-w-0 px-1 rounded-md text-[11px] font-medium truncate ${focusRingClass} ${
                  isActive
                    ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
                    : "text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
                }`}
              >
                {/* Shared layoutId makes this pill slide/resize from its
                    previous tab's position to this one rather than the old
                    instant background swap — framer-motion tracks the single
                    "active pill" across the two buttons that (un)mount it.
                    -z-10 (rather than making the label span position:relative
                    to paint over it) keeps the label a plain, unpositioned
                    span — Chrome silently drops the "…" and hard-clips
                    instead of ellipsizing when a positioned descendant sits
                    inside a truncate/text-overflow box, which a `relative`
                    label span here triggered. The button needs its own z-0
                    (on top of the existing `relative`) for that -z-10 to
                    stay scoped to this button's own stacking context —
                    without it, the pill's negative z-index escaped past the
                    button (which wasn't a stacking context on its own) and
                    rendered behind the whole tab row's background, making it
                    invisible. */}
                {isActive && (
                  <motion.span
                    layoutId="filterTabActivePill"
                    className="absolute inset-0 -z-10 bg-white dark:bg-slate-900 rounded-md shadow"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                  />
                )}
                {t(labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* flex-1 min-h-0 lives directly on the scrolling element itself
          (not a separate sizing wrapper around it) — that's what lets it
          participate correctly in the panel's own max-h-[65vh] shrink-to-fit
          the same way it always did: the browser sizes this against its
          actual (padded, multi-section) content, and only clamps/scrolls it
          once that content doesn't fit. Wrapping it in an extra div broke
          exactly that: the wrapper's hypothetical size no longer reflected
          real content (flex-basis:0 on both, so effectively zero), so the
          panel stopped growing to fill the available space at all, and a
          later h-full/absolute-inset-0 attempt on the inner div fought the
          same problem from the other direction. Position: sticky on the
          shadow children (rather than absolute against a separate
          non-scrolling wrapper) solves the original problem — pinning them
          to the current top/bottom of the *visible* scrolled area — without
          needing that wrapper at all: a sticky child still scrolls with its
          container's content up until it would go off-screen, then holds at
          its offset, exactly the "stays at the edge of what's currently
          visible" behavior this needs. */}
      <div
        ref={scrollContentRef}
        onScroll={updateScrollShadows}
        className="relative flex-1 min-h-0 overflow-y-auto"
      >
        {/* Negative margin cancels its own height out of the content flow
            (so its presence doesn't add extra scroll distance or shift
            anything below it) while still occupying real space for
            position: sticky to hold it against as the container scrolls. */}
        {showTopScrollShadow && (
          <div className="sticky top-0 h-4 -mb-4 z-10 pointer-events-none bg-gradient-to-b from-white dark:from-slate-900 to-transparent" />
        )}
        <div className="px-3 py-3 space-y-3">
        {/* mode="wait" so the outgoing tab's content finishes fading out
            before the incoming one fades in — running both at once briefly
            overlapped two unrelated tabs' worth of content in the same
            space, which read as a flicker rather than a clean swap. Each
            tab's block below carries its own key={activeTab's id} so
            AnimatePresence treats a tab switch as an exit+enter instead of
            an in-place update (which wouldn't animate at all, since none of
            these blocks' own props change shape between tabs). */}
        <AnimatePresence mode="wait" initial={false}>
        {activeTab === "time" && (
          <motion.div
            key="time"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("dateRange")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DATE_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={DATE_RANGE_ICONS[id].Icon}
                    iconColorClass={DATE_RANGE_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={whenChip?.value === id}
                    onClick={() => applyWhen(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("timeOfDay")}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <TimeOfDayButton
                  Icon={ANY_TIME_ICON.Icon}
                  iconColorClass={ANY_TIME_ICON.colorClass}
                  label={t("timeOfDayAnyTime")}
                  isActive={!timeChip}
                  onClick={clearTimeOfDay}
                  focusRingClass={focusRingClass}
                />
                {TIME_OF_DAY_FILTER_OPTIONS.map(({ id, labelKey, helperKey }) => (
                  <TimeOfDayButton
                    key={id}
                    Icon={TIME_OF_DAY_ICONS[id].Icon}
                    iconColorClass={TIME_OF_DAY_ICONS[id].colorClass}
                    label={t(labelKey)}
                    helperText={t(helperKey)}
                    isActive={timeChip?.value === id}
                    onClick={() => applyTimeOfDay(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("durationLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={DURATION_ICONS[id].Icon}
                    iconColorClass={DURATION_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={durationChip?.value === id}
                    onClick={() => applyDuration(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("customRange")}
              </p>
              <DateRangeCalendar
                from={customFrom}
                to={customTo}
                onChange={(nextFrom, nextTo) => {
                  setCustomFrom(nextFrom);
                  setCustomTo(nextTo);
                }}
                focusRingClass={focusRingClass}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={applyCustomRange}
                  disabled={!customFrom || !customTo}
                  className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border disabled:opacity-50 ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${focusRingClass}`}
                >
                  {t("applyRange")}
                </button>
                {activeCustomRange && (
                  <button
                    type="button"
                    onClick={clearCustomRange}
                    aria-label={t("clearCustomRange")}
                    className={`p-1 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded ${focusRingClass}`}
                  >
                    <CloseSolidIcon className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "meeting" && (
          <motion.div
            key="meeting"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("platformLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {VIDEO_PLATFORM_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={PLATFORM_ICONS[id].Icon}
                    iconColorClass={PLATFORM_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={platformChip?.value === id}
                    onClick={() => applyPlatform(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("locationLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {LOCATION_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={LOCATION_ICONS[id].Icon}
                    iconColorClass={LOCATION_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={locationChip?.value === id}
                    onClick={() => applyLocation(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("meetingCharacteristics")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_TYPE_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={EVENT_TYPE_ICONS[id].Icon}
                    iconColorClass={EVENT_TYPE_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={hasChip?.value === id}
                    onClick={() => applyEventType(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
                {RECURRING_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={RECURRING_ICONS[id].Icon}
                    iconColorClass={RECURRING_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={recurringChip?.value === id}
                    onClick={() => applyRecurring(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <TimeOfDayButton
                Icon={AlertCircleIcon}
                iconColorClass="text-orange-500 dark:text-orange-400"
                label={t("conflicts")}
                helperText={t("conflictsHelper")}
                isActive={Boolean(conflictsChip)}
                onClick={toggleConflicts}
                focusRingClass={focusRingClass}
                fullWidth
                tone="orange"
              />
              <TimeOfDayButton
                Icon={OrganizerIcon}
                iconColorClass="text-amber-500 dark:text-amber-400"
                label={t("awaitingResponses")}
                helperText={t("awaitingResponsesHelper")}
                isActive={Boolean(awaitingChip)}
                onClick={toggleAwaitingResponses}
                focusRingClass={focusRingClass}
                fullWidth
                tone="amber"
              />
            </div>
          </motion.div>
        )}

        {activeTab === "people" && (
          <motion.div
            key="people"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("hostedByLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ORGANIZER_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={ORGANIZER_ICONS[id].Icon}
                    iconColorClass={ORGANIZER_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={organizerChip?.value === id}
                    onClick={() => applyOrganizer(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1.5 min-w-0 block">
                <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-slate-400">
                  <AttendeeOutlineIcon width={12} height={12} className="shrink-0" />
                  {t("attendeeFilterLabel")}
                </span>
                <input
                  type="text"
                  value={attendeeInput}
                  onChange={(e) => setAttendeeInput(e.target.value)}
                  onBlur={commitAttendee}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitAttendee();
                    }
                  }}
                  placeholder={t("attendeeFilterPlaceholder")}
                  spellCheck={false}
                  autoComplete="off"
                  className={`w-full text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${focusRingClass}`}
                />
              </label>
              <label className="space-y-1.5 min-w-0 block">
                <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-slate-400">
                  <OrganizerIcon width={12} height={12} className="shrink-0" />
                  {t("organizerFilterLabel")}
                </span>
                <input
                  type="text"
                  value={organizerInput}
                  onChange={(e) => setOrganizerInput(e.target.value)}
                  onBlur={commitOrganizer}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitOrganizer();
                    }
                  }}
                  placeholder={t("organizerFilterPlaceholder")}
                  spellCheck={false}
                  autoComplete="off"
                  className={`w-full text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${focusRingClass}`}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("sizeLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={SIZE_ICONS[id].Icon}
                    iconColorClass={SIZE_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={sizeChip?.value === id}
                    onClick={() => applySize(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <TimeOfDayButton
              Icon={GlobeOutlineIcon}
              iconColorClass="text-teal-500 dark:text-teal-400"
              label={t("externalAttendees")}
              helperText={t("externalAttendeesHelper")}
              isActive={Boolean(externalChip)}
              onClick={toggleExternalAttendees}
              focusRingClass={focusRingClass}
              fullWidth
            />
          </motion.div>
        )}

        {activeTab === "status" && (
          <motion.div
            key="status"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("myRsvpStatus")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {RSVP_STATUS_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={RSVP_STATUS_ICONS[id].Icon}
                    iconColorClass={RSVP_STATUS_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={rsvpChip?.value === id}
                    onClick={() => applyRsvpStatus(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("eventStatusLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_STATUS_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={EVENT_STATUS_ICONS[id].Icon}
                    iconColorClass={EVENT_STATUS_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={statusChip?.value === id}
                    onClick={() => applyEventStatus(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("pastEvents")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PAST_DATE_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={PAST_DATE_ICONS[id].Icon}
                    iconColorClass={PAST_DATE_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={whenChip?.value === id}
                    onClick={() => applyWhen(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "more" && (
          <motion.div
            key="more"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("descriptionLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DESCRIPTION_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={DESCRIPTION_ICONS[id].Icon}
                    iconColorClass={DESCRIPTION_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={descriptionChip?.value === id}
                    onClick={() => applyDescription(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("attachmentTypeLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FILETYPE_FILTER_OPTIONS.map(({ id, labelKey }) => (
                  <FilterToggleButton
                    key={id}
                    Icon={FILETYPE_ICONS[id].Icon}
                    iconColorClass={FILETYPE_ICONS[id].colorClass}
                    label={t(labelKey)}
                    isActive={filetypeChip?.value === id}
                    onClick={() => applyFiletype(id)}
                    focusRingClass={focusRingClass}
                  />
                ))}
              </div>
            </div>

            {sources.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                  {t("calendarsFilterLabel")}
                </p>
                <div className="space-y-0.5 max-h-32 overflow-y-auto">
                  {sources.map((source) => {
                    const isChecked =
                      selectedCalendarKeys === null || selectedCalendarKeys.has(source.key);
                    const ProviderIcon =
                      source.provider === "outlook"
                        ? OutlookIcon
                        : source.provider === "zoom"
                          ? ZoomIcon
                          : GmailIcon;
                    const name = source.calendar
                      ? getCalendarDisplayName(source.calendar, t)
                      : source.provider === "outlook"
                        ? "Outlook"
                        : source.provider === "zoom"
                          ? "Zoom"
                          : "Google";
                    const dotColor = source.calendar?.backgroundColor || "#9CA3AF";

                    return (
                      <button
                        key={source.key}
                        type="button"
                        onClick={() => onToggleCalendarKey(source.key)}
                        className={`w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                      >
                        <span
                          className={`shrink-0 w-3.5 h-3.5 rounded flex items-center justify-center border ${
                            isChecked
                              ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
                              : "border-gray-300 dark:border-slate-600"
                          }`}
                        >
                          {isChecked && (
                            <CheckedRoundedIcon
                              width={10}
                              height={10}
                              className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                            />
                          )}
                        </span>
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <ProviderIcon
                          width={11}
                          height={11}
                          className="shrink-0 text-gray-400 dark:text-slate-400"
                        />
                        <span className="flex-1 min-w-0 text-left text-xs text-gray-600 dark:text-slate-300 whitespace-nowrap overflow-hidden text-ellipsis">
                          {name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "review" && (
          <motion.div
            key="review"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-3">
            <div className="rounded-lg border border-gray-200 dark:border-slate-700 divide-y divide-gray-100 dark:divide-slate-800 overflow-hidden">
              {visibleReviewRows.map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setActiveTab(row.tabId)}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                >
                  <row.Icon width={14} height={14} className="shrink-0 text-gray-400 dark:text-slate-500" />
                  <span className="min-w-0 flex-1 text-xs font-medium text-gray-700 dark:text-slate-200 truncate">
                    {row.label}
                  </span>
                  <span className="shrink-0 max-w-[45%] text-xs text-gray-500 dark:text-slate-400 truncate">
                    {row.value}
                  </span>
                  <NextChevron className="shrink-0 w-2 h-2.5 text-gray-300 dark:text-slate-600" />
                </button>
              ))}
              {hiddenReviewRowCount > 0 && (
                <button
                  type="button"
                  onClick={() => setReviewExpanded(true)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 text-left text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                >
                  {`+${hiddenReviewRowCount} ${t("moreFiltersLabel")}`}
                  <DownChevronIcon width={14} height={14} />
                </button>
              )}
              {reviewExpanded && hiddenReviewRowCount === 0 && reviewRows.length > REVIEW_VISIBLE_ROW_COUNT && (
                <button
                  type="button"
                  onClick={() => setReviewExpanded(false)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 text-left text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                >
                  {t("showFewerFiltersLabel")}
                  <DownChevronIcon width={14} height={14} className="rotate-180" />
                </button>
              )}
            </div>

            <div
              className={`flex items-center gap-2.5 rounded-lg border p-2.5 ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`}
            >
              <SearchIcon width={14} height={14} className={`shrink-0 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-700 dark:text-slate-200 truncate">
                  {resultCount} {t("eventsFoundLabel")}
                </p>
                <p className="text-[10px] text-gray-500 dark:text-slate-400 truncate">
                  {t("matchingAllActiveFilters")}
                </p>
              </div>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
        </div>
        {showBottomScrollShadow && (
          <div className="sticky bottom-0 h-4 -mt-4 z-10 pointer-events-none bg-gradient-to-t from-white dark:from-slate-900 to-transparent" />
        )}
      </div>

      <div className="shrink-0 border-t border-gray-100 dark:border-slate-800 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 leading-tight">
          {/* The Review tab shows its own richer "N events found" card
              inline above this footer (see activeTab === "review" above) —
              repeating the same count here too would just be noise. */}
          {activeTab !== "review" && (
            <>
              <p className="text-xs font-semibold text-gray-700 dark:text-slate-200 truncate">
                {resultCount} {t("eventsFoundLabel")}
              </p>
              {hasActiveFilters && (
                <p className="text-[10px] text-gray-400 dark:text-slate-500 truncate">
                  {t("matchingYourFilters")}
                </p>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClearFilters}
            disabled={!hasActiveFilters}
            className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-transparent ${focusRingClass}`}
          >
            {t("resetLabel")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${focusRingClass}`}
          >
            {t("applyFiltersLabel")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterPanel;
