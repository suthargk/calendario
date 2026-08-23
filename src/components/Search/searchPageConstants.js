import AttendeeOutlineIcon from "../../assets/icons/AttendeeOutlineIcon";
import CalendarCheckIcon from "../../assets/icons/CalendarCheckIcon";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import CalendarSecondaryIcon from "../../assets/icons/CalendarSecondaryIcon";
import PaperclipIcon from "../../assets/icons/PaperclipIcon";
import SunIcon from "../../assets/icons/SunIcon";

export const REMOTE_SEARCH_DEBOUNCE_MS = 500;
// Slightly longer than the remote-search debounce above so a natural-
// language phrase ("next week", "google meet") doesn't rewrite itself out
// from under the user while they're still mid-sentence — this fires once
// typing actually pauses, same idea as the field-value autocomplete
// dropdown waiting for a caret move rather than reacting to every keystroke.
export const NL_CONVERT_DEBOUNCE_MS = 700;
export const SKELETON_ROW_COUNT = 5;

// Discoverability shortcuts for the smart search terms in searchUtils.js
// (getSmartFilter): the query set here is the canonical English phrase the
// filter matches on, independent of `labelKey`'s translated display text, so
// the chip works the same in every language regardless of the UI locale.
// Only "today" carries the full accent treatment (border/bg/text) — it's the
// default/most-used filter. The rest are neutral bordered buttons, each with
// its own fixed icon color for quick visual scanning instead of borrowing the
// user's accent color.
export const QUICK_FILTERS = [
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
export const QUICK_FILTER_ACCENT_INTERACTIVE = {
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
export const seriesKeyOf = (event) => {
  const seriesId =
    event.recurringEventId || (event.recurrence ? event.id : null);
  return seriesId ? `${seriesId}-${event.calendarId || "primary"}` : null;
};

export const eventKeyOf = (event) =>
  `${event.id}-${event.calendarId || "primary"}`;
