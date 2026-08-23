import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import CalendarCheckIcon from "../../../assets/icons/CalendarCheckIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CalendarSecondaryIcon from "../../../assets/icons/CalendarSecondaryIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import FileIcon from "../../../assets/icons/FileIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import MoonIcon from "../../../assets/icons/MoonIcon";
import OrganizerIcon from "../../../assets/icons/OrganizerIcon";
import PaperclipIcon from "../../../assets/icons/PaperclipIcon";
import QuestionMark from "../../../assets/icons/QuestionMark";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import SunIcon from "../../../assets/icons/SunIcon";
import SunriseIcon from "../../../assets/icons/SunriseIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";

// Icon + fixed color per option, one map per filter row — UI-only concern,
// so these live here rather than in the plain-data options lists in
// searchUtils.js. Colors mostly mirror QUICK_FILTERS' own choices
// (searchPageConstants.js) for the options they share (today/tomorrow/this
// week/next week, meetings, attachments), so the same concept reads as the
// same color in both the browse page and this panel.
export const DATE_RANGE_ICONS = {
  today: { Icon: CalendarCheckIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  tomorrow: { Icon: SunIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  "this-week": { Icon: CalendarSecondaryIcon, colorClass: "text-violet-500 dark:text-violet-400" },
  "next-week": { Icon: CalendarIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
};

export const PAST_DATE_ICONS = {
  yesterday: { Icon: CalendarSecondaryIcon, colorClass: "text-cyan-500 dark:text-cyan-400" },
  "last-week": { Icon: CalendarIcon, colorClass: "text-sky-500 dark:text-sky-400" },
  "last-30-days": { Icon: TimeClockOutlinedIcon, colorClass: "text-teal-500 dark:text-teal-400" },
};

export const EVENT_TYPE_ICONS = {
  attendees: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
  meeting: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  attachments: { Icon: PaperclipIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

export const DURATION_ICONS = {
  "under-30": { Icon: TimeClockOutlinedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  "30-60": { Icon: TimeClockOutlinedIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  "over-60": { Icon: TimeClockOutlinedIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  "all-day": { Icon: CalendarIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
};

// One icon + color per time-of-day bucket (see TIME_OF_DAY_FILTER_OPTIONS
// in searchUtils.js).
export const TIME_OF_DAY_ICONS = {
  morning: { Icon: SunriseIcon, colorClass: "text-orange-500 dark:text-orange-400" },
  afternoon: { Icon: SunIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  evening: { Icon: MoonIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
  "all-day": { Icon: CalendarIcon, colorClass: "text-teal-500 dark:text-teal-400" },
};
export const ANY_TIME_ICON = { Icon: TimeClockOutlinedIcon, colorClass: "text-gray-400 dark:text-slate-400" };

// My own RSVP on an event vs. the event's own status (see rsvp:/status: in
// searchUtils.js) — deliberately distinct icon sets even though a couple of
// values share a name (both have a "Tentative"), so the two rows don't read
// as duplicates of each other at a glance.
export const RSVP_STATUS_ICONS = {
  accepted: { Icon: CheckedRoundedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  declined: { Icon: CloseSolidIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  tentative: { Icon: QuestionMark, colorClass: "text-amber-500 dark:text-amber-400" },
  "needs-action": { Icon: TimeClockOutlinedIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

export const EVENT_STATUS_ICONS = {
  confirmed: { Icon: CheckedRoundedIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  tentative: { Icon: QuestionMark, colorClass: "text-amber-500 dark:text-amber-400" },
  cancelled: { Icon: AlertCircleIcon, colorClass: "text-rose-500 dark:text-rose-400" },
};

export const RECURRING_ICONS = {
  yes: { Icon: RefreshIcon, colorClass: "text-violet-500 dark:text-violet-400" },
  no: { Icon: CalendarIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

// Same icon for all three — a bucketed count rather than distinct concepts
// (compare Duration's TimeClockOutlinedIcon reused across its buckets) —
// differentiated by color alone, cool-to-warm as the group gets bigger.
export const SIZE_ICONS = {
  solo: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
  "one-on-one": { Icon: AttendeeOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  group: { Icon: AttendeeOutlineIcon, colorClass: "text-violet-500 dark:text-violet-400" },
};

export const PLATFORM_ICONS = {
  "google-meet": { Icon: VideoCameraOutlineIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  teams: { Icon: VideoCameraOutlineIcon, colorClass: "text-indigo-500 dark:text-indigo-400" },
  zoom: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
};

export const LOCATION_ICONS = {
  physical: { Icon: MapPinIcon, colorClass: "text-rose-500 dark:text-rose-400" },
  virtual: { Icon: VideoCameraOutlineIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  none: { Icon: MapPinIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

export const ORGANIZER_ICONS = {
  me: { Icon: OrganizerIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  others: { Icon: AttendeeOutlineIcon, colorClass: "text-gray-500 dark:text-slate-400" },
};

export const DESCRIPTION_ICONS = {
  yes: { Icon: FileIcon, colorClass: "text-emerald-500 dark:text-emerald-400" },
  no: { Icon: FileIcon, colorClass: "text-gray-400 dark:text-slate-400" },
};

export const FILETYPE_ICONS = {
  docs: { Icon: FileIcon, colorClass: "text-blue-500 dark:text-blue-400" },
  slides: { Icon: FileIcon, colorClass: "text-amber-500 dark:text-amber-400" },
  pdf: { Icon: FileIcon, colorClass: "text-rose-500 dark:text-rose-400" },
};

// Idle-state background for the small set of standalone toggles that read
// as info cards rather than plain options (Conflicts/Awaiting responses) —
// applied only while inactive so the existing accent-colored selected state
// (shared with every other button in the panel) still communicates
// "on" unambiguously.
export const TONE_IDLE_CLASSES = {
  amber:
    "border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30",
  orange:
    "border-orange-200 dark:border-orange-900/60 bg-orange-50/70 dark:bg-orange-950/20 hover:bg-orange-50 dark:hover:bg-orange-950/30",
};
