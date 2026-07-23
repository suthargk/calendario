import React, { useContext, useEffect, useMemo, useState } from "react";

import { AccentColorContext } from "../../App";
import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import AttendeeOutlineIcon from "../../assets/icons/AttendeeOutlineIcon";
import CalendarCheckIcon from "../../assets/icons/CalendarCheckIcon";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import CalendarSecondaryIcon from "../../assets/icons/CalendarSecondaryIcon";
import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import FileIcon from "../../assets/icons/FileIcon";
import GlobeOutlineIcon from "../../assets/icons/GlobeOutlineIcon";
import GmailIcon from "../../assets/icons/GmailIcon";
import MapPinIcon from "../../assets/icons/MapPinIcon";
import MoonIcon from "../../assets/icons/MoonIcon";
import OrganizerIcon from "../../assets/icons/OrganizerIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import PaperclipIcon from "../../assets/icons/PaperclipIcon";
import QuestionMark from "../../assets/icons/QuestionMark";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import SunIcon from "../../assets/icons/SunIcon";
import SunriseIcon from "../../assets/icons/SunriseIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraOutlineIcon from "../../assets/icons/VideoCameraOutlineIcon";
import { borderColor, subtleBgColor, textColor } from "../../color";
import { getCalendarDisplayName } from "../../hooks/useCalendarInfo";
import { useTranslation } from "../../i18n";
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
      className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border whitespace-nowrap ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
          : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      {Icon && <Icon width={13} height={13} className={`shrink-0 ${iconColorClass || ""}`} />}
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

// Larger, icon+helper-text variant of FilterToggleButton, used for the Time
// of day row (extra context on the exact hour range) and the standalone
// "Awaiting responses" toggle (extra context on what it actually checks) —
// both need more than a single-line label to read unambiguously, unlike
// e.g. "Meetings" or "This week" elsewhere in the panel.
const TimeOfDayButton = ({
  Icon,
  iconColorClass,
  label,
  helperText,
  isActive,
  onClick,
  focusRingClass,
  fullWidth,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left ${
        fullWidth ? "w-full" : ""
      } ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
          : "border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      <Icon width={16} height={16} className={`shrink-0 ${iconColorClass}`} />
      <span className="min-w-0 flex flex-col leading-tight">
        <span
          className={`text-xs font-medium truncate ${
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
const FilterPanel = ({
  query,
  onQueryChange,
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onClearCalendars,
  focusRingClass,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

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

  const hasActiveFilters =
    Boolean(
      whenChip ||
        hasChip ||
        attendeeChip ||
        fromChip ||
        timeChip ||
        durationChip ||
        rsvpChip ||
        statusChip ||
        awaitingChip ||
        recurringChip ||
        sizeChip ||
        platformChip ||
        locationChip ||
        conflictsChip ||
        organizerChip ||
        externalChip ||
        descriptionChip ||
        filetypeChip
    ) || selectedCalendarKeys !== null;

  const handleClearFilters = () => {
    const { text } = parseSearchQuery(query);
    onQueryChange(text);
    onClearCalendars();
  };

  return (
    // Renders as a floating popover (see index.jsx, which positions this
    // absolutely below the search header) rather than pushing the page's own
    // content down — so it needs an opaque background of its own, and a
    // height cap independently scrollable here (rather than relying on the
    // page's own results scroll area, which sits underneath this as a
    // sibling) so nothing past the cap is ever unreachable, in both the
    // fixed-height popup and the full-height side panel (vh scales with
    // either).
    <div className="rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-3 space-y-3 max-h-[40vh] overflow-y-auto">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
          {t("timeBased")}
        </p>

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

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
            {t("customRange")}
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              aria-label={t("fromDate")}
              className={`text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 ${focusRingClass}`}
            />
            <span className="text-xs text-gray-400 dark:text-slate-500">–</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              aria-label={t("toDate")}
              min={customFrom || undefined}
              className={`text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 ${focusRingClass}`}
            />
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
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-3">
        <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
          {t("statusAndResponse")}
        </p>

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

        <TimeOfDayButton
          Icon={OrganizerIcon}
          iconColorClass="text-amber-500 dark:text-amber-400"
          label={t("awaitingResponses")}
          helperText={t("awaitingResponsesHelper")}
          isActive={Boolean(awaitingChip)}
          onClick={toggleAwaitingResponses}
          focusRingClass={focusRingClass}
          fullWidth
        />
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-3">
        <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
          {t("meetingCharacteristics")}
        </p>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
            {t("recurringLabel")}
          </p>
          <div className="flex flex-wrap gap-1.5">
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

        <TimeOfDayButton
          Icon={AlertCircleIcon}
          iconColorClass="text-orange-500 dark:text-orange-400"
          label={t("conflicts")}
          helperText={t("conflictsHelper")}
          isActive={Boolean(conflictsChip)}
          onClick={toggleConflicts}
          focusRingClass={focusRingClass}
          fullWidth
        />
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
          {t("eventType")}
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
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-3">
        <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
          {t("peopleLabel")}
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

      <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-3">
        <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
          {t("contentLabel")}
        </p>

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
              const ProviderIcon = source.provider === "outlook" ? OutlookIcon : GmailIcon;
              const name = source.calendar
                ? getCalendarDisplayName(source.calendar, t)
                : source.provider === "outlook"
                  ? "Outlook"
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

      {hasActiveFilters && (
        <button
          type="button"
          onClick={handleClearFilters}
          className={`text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
        >
          {t("clearFilters")}
        </button>
      )}
    </div>
  );
};

export default FilterPanel;
