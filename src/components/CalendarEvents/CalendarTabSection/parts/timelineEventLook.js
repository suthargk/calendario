import { createContext, useContext } from "react";

import {
  bgLinearGradientColor,
  borderColor,
  getEventLeftBorderColorClass,
  HeadingTextColor,
  textColor,
} from "../../../../color";

// What the timeline's cells, previews and drag ghosts share about how events
// are drawn (see timelinePrefs.js): whether they take their own color or
// their calendar's. Provided by TimelineDay.
export const TimelineLookContext = createContext({ colorBy: "event" });

// How long before an event starts its Join button shows.
const JOIN_LEAD_MINUTES = 10;

export const isOngoing = (event, now) =>
  now > new Date(event.start.dateTime) && now < new Date(event.end?.dateTime);

// The signed-in user's answer to the invite: "accepted", "declined",
// "tentative" or "needsAction" — or null for an event with no invite to
// answer (no guests, or one you organized). Zoom's attendee list is an access
// list rather than RSVPs (see useEventCardRsvp), so it never has one.
export const getSelfResponse = (event) => {
  if (event.provider === "zoom" || event.organizer?.self) return null;
  const self = (event.attendees || []).find((attendee) => attendee.self);
  if (!self) return null;
  return self.responseStatus || "needsAction";
};

export const isDeclined = (event) => getSelfResponse(event) === "declined";

// A meeting link worth putting on the cell: the meeting is on now, or starts
// within JOIN_LEAD_MINUTES — and you haven't said you won't go.
export const isJoinable = (event, now) => {
  if (!event.hangoutLink || !event.start?.dateTime || isDeclined(event)) return false;
  const startsIn = (new Date(event.start.dateTime) - now) / 60000;
  return startsIn <= JOIN_LEAD_MINUTES && now < new Date(event.end?.dateTime);
};

// Zoom meetings belong to no calendar, so they get Zoom's own blue.
export const getCalendarColor = (event) =>
  event.calendarColor || (event.provider === "zoom" ? "#2D8CFF" : "#4285F4");

const RESPONSE_LABEL_KEYS = {
  declined: "rsvpStatusDeclined",
  tentative: "rsvpStatusTentative",
  needsAction: "rsvpStatusNeedsAction",
};

// Colors, borders and text styles of one event's cell. In "calendar" mode the
// color comes from a CSS variable (`--cal`, set in `style`), since calendar
// colors are arbitrary hex values rather than palette names. On top of that:
// declined events are hollowed out and struck through, tentative ones hatched
// (`isHatched`), and ones still waiting for an answer get a dashed border.
export const getEventLook = (event, now, colorBy) => {
  const { color } = event;
  const response = getSelfResponse(event);
  const byCalendar = colorBy === "calendar";

  const colorClassName = byCalendar
    ? "bg-[color:color-mix(in_srgb,var(--cal)_14%,white)] border-[color:color-mix(in_srgb,var(--cal)_35%,white)] dark:bg-slate-800 dark:border-slate-700"
    : `bg-gradient-to-b ${bgLinearGradientColor[color]} ${borderColor[color].light} ${getEventLeftBorderColorClass(color, isOngoing(event, now))} dark:from-slate-800 dark:to-slate-800 dark:border-slate-700`;

  const responseClassName = {
    declined: "!bg-none !bg-white/70 dark:!bg-slate-900/40",
    needsAction: "border-dashed",
  }[response] ?? "";

  return {
    response,
    responseLabelKey: RESPONSE_LABEL_KEYS[response] ?? null,
    isHatched: response === "tentative",
    className: `${colorClassName} ${responseClassName}`,
    // The calendar's color stays on the left edge in dark mode too — it's the
    // only place it shows there.
    style: byCalendar
      ? { "--cal": getCalendarColor(event), borderLeftColor: "var(--cal)" }
      : undefined,
    // Hyphenated rather than cut anywhere when a word is wider than a narrow
    // column (needs the page's `lang`, see useTranslation).
    titleClassName: `break-words hyphens-auto text-xs font-medium leading-4 ${
      byCalendar ? "text-gray-900" : HeadingTextColor[color]
    } dark:text-slate-50 ${response === "declined" ? "line-through decoration-1 opacity-70" : ""}`,
    timeClassName: `text-[11px] leading-[14px] opacity-75 ${
      byCalendar ? "text-gray-700" : textColor[color].darkest
    } dark:text-slate-400 dark:opacity-100`,
  };
};

export const useEventLook = (event, now) => {
  const { colorBy } = useContext(TimelineLookContext);
  return getEventLook(event, now, colorBy);
};

// Diagonal stripes laid over a tentative event's cell.
export const HATCH_CLASS =
  "pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_5px,rgba(100,116,139,0.16)_5px_10px)] dark:bg-[repeating-linear-gradient(135deg,transparent_0_5px,rgba(148,163,184,0.14)_5px_10px)]";
