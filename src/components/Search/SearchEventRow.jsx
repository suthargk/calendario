import React, { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import MapPinIcon from "../../assets/icons/MapPinIcon";
import NextChevron from "../../assets/icons/NextChevron";
import VideoCameraOutlineIcon from "../../assets/icons/VideoCameraOutlineIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import {
  bgColor,
  borderColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../color";
import { useTranslation } from "../../i18n";
import {
  formatCompactTime,
  formatDurationShort,
  formatEventDateTime,
  getCalendarDaySpan,
  getRemainingMinutes,
} from "../../utils/timeFormat";
import { isDeclined } from "../CalendarEvents/CalendarTabSection/parts/timelineEventLook";
import {
  getEventEnd,
  getEventStart,
  isGoogleMeetLink,
  isTeamsLink,
  isZoomLink,
} from "./searchUtils";

const HighlightedText = ({ text, query }) => {
  if (!query) return text;

  const matchIndex = text.toLowerCase().indexOf(query.toLowerCase());
  if (matchIndex === -1) return text;

  return (
    <>
      {text.slice(0, matchIndex)}
      <mark className="bg-amber-200 dark:bg-amber-500/40 dark:text-inherit rounded-sm">
        {text.slice(matchIndex, matchIndex + query.length)}
      </mark>
      {text.slice(matchIndex + query.length)}
    </>
  );
};

// The Join button's tint per accent, as in the mockup: a soft accent fill
// with accent text. Spelled out per accent so Tailwind's scanner emits each
// class (a template-built `bg-${accent}-100` never appears in source).
const JOIN_TINT = {
  blue: "bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:hover:bg-blue-500/30",
  rose: "bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:hover:bg-rose-500/30",
  green: "bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-500/20 dark:text-green-200 dark:hover:bg-green-500/30",
  teal: "bg-teal-100 text-teal-700 hover:bg-teal-200 dark:bg-teal-500/20 dark:text-teal-200 dark:hover:bg-teal-500/30",
  indigo: "bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30",
  violet: "bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-violet-500/20 dark:text-violet-200 dark:hover:bg-violet-500/30",
  orange: "bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-500/20 dark:text-orange-200 dark:hover:bg-orange-500/30",
};

const PROVIDER_LABELS = { google: "Google", outlook: "Outlook", zoom: "Zoom" };

const getPlatformLabel = (link) => {
  if (isGoogleMeetLink(link)) return "Google Meet";
  if (isTeamsLink(link)) return "Microsoft Teams";
  if (isZoomLink(link)) return "Zoom";
  return null;
};

// "Khushi Nair" -> "Khushi N.", plus "+2" when there are more guests — the
// one other person a meeting is with, short enough for the details line.
const getPeopleLabel = (event) => {
  const others = (event.attendees || []).filter(
    (attendee) => !attendee.self && !attendee.resource,
  );
  if (!others.length) return null;
  const { displayName, email } = others[0];
  const name = displayName
    ? displayName.replace(/^(\S+)\s+(\S).*$/, "$1 $2.")
    : (email || "").split("@")[0];
  return others.length > 1 ? `${name} +${others.length - 1}` : name;
};

// One event in the search page's lists: start/end times in a column, the
// event's color as a bar, then its title over a details line — the meeting
// platform and who it's with, else its location, else its provider — plus
// a countdown for later today. A meeting that's still ahead gets a Join
// button; the highlighted row shows ↵ instead, since Enter opens it.
//
// `seriesCount` switches the row into its collapsed-series form: it stands
// for all matched occurrences of one recurring event, shows their count, and
// selecting it drills into the per-month occurrence list instead of
// navigating the calendar.
const SearchEventRow = ({
  event,
  query = "",
  isActive,
  isPast,
  onSelect,
  rowRef,
  seriesCount,
}) => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const { accentColor } = useContext(AccentColorContext);

  const startDateTime = getEventStart(event);
  const endDateTime = getEventEnd(event);
  // originalStartTime covers cancelled occurrences, which carry no `start`
  // at all (same fallback as getEventStart) — without it a cancelled timed
  // event would render as "All day".
  const isAllDay = !(event.start?.dateTime || event.originalStartTime?.dateTime);
  const now = new Date();
  const startsAt = new Date(startDateTime);
  const endsAt = endDateTime ? new Date(endDateTime) : null;

  // All-day multi-day events store an exclusive `end.date` (a day past the
  // last shown day), so span math only applies to timed events here — same
  // scope as the cross-day badge on the main calendar card.
  const isMultiDay =
    !isAllDay &&
    Boolean(endDateTime) &&
    formatEventDateTime(startDateTime, timeFormat).shortDate !==
      formatEventDateTime(endDateTime, timeFormat).shortDate;
  const dayCount = isMultiDay ? getCalendarDaySpan(startDateTime, endDateTime) : null;

  const startLabel = isAllDay ? t("allDay") : formatCompactTime(startDateTime, timeFormat);
  // "—" for an event with no length of its own (or no end at all).
  const endLabel =
    isAllDay || !endsAt || endsAt.getTime() === startsAt.getTime()
      ? "—"
      : formatCompactTime(endDateTime, timeFormat);

  const platform = getPlatformLabel(event.hangoutLink);
  const people = getPeopleLabel(event);
  const isLive = !isAllDay && endsAt && startsAt <= now && now < endsAt;
  const isLaterToday =
    !isAllDay && startsAt > now && startsAt.toDateString() === now.toDateString();
  const timing = isLive
    ? t("liveNow")
    : isLaterToday
      ? t("startsInShort").replace(
          "{time}",
          formatDurationShort(getRemainingMinutes(startsAt, now)),
        )
      : null;

  const DetailIcon = platform
    ? VideoCameraOutlineIcon
    : event.location
      ? MapPinIcon
      : null;
  const details = (
    platform
      ? [platform, people, timing]
      : event.location
        ? [event.location, timing]
        : [PROVIDER_LABELS[event.provider] || PROVIDER_LABELS.google, timing]
  )
    .filter(Boolean)
    .join(" · ");

  const showJoin =
    Boolean(event.hangoutLink) &&
    !seriesCount &&
    !isPast &&
    event.status !== "cancelled" &&
    !isDeclined(event);

  const barClass = bgColor[event.color]?.light || "bg-blue-500";
  const dayCountBadgeClasses = event.color
    ? `${subtleBgColor[event.color].light} ${subtleBgColor[event.color].darkMode.dark} ${borderColor[event.color].dark} ${borderColor[event.color].darkMode.dark} ${textColor[event.color].dark}`
    : "bg-gray-100 dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-600 dark:text-slate-300";

  return (
    <div className={`relative transition-opacity duration-300 ${isPast ? "opacity-50" : ""}`}>
      <button
        ref={rowRef}
        onClick={() => onSelect(event)}
        // Marks this button as a navigableItems row so the page-level
        // handleKeyDown recognizes arrow-key presses fired while a row itself
        // holds focus (reached via Tab or a click), not just while the search
        // input does — see index.jsx's handleKeyDown.
        data-nav-row="true"
        className={`relative w-full flex items-stretch gap-3 px-2.5 py-2.5 rounded-xl text-left ${showJoin ? "pr-[72px]" : ""} ${
          isActive
            ? // The highlight below (on the shared motion.span) already
              // marks this row as current — skipping the focus ring here
              // avoids a second ring stacking on it when this same row is
              // also the browser-focused one (e.g. after a click).
              ""
            : `hover:bg-gray-50 dark:hover:bg-slate-800/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`
        }`}
      >
        {/* Shared layoutId: framer-motion slides this highlight from the
            previous active row to this one (arrow-key navigation) instead of
            popping it in/out per row, same "magic move" as Tab.jsx's tab
            underline. */}
        {isActive && (
          <motion.span
            layoutId="search-active-row-bg"
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 40,
              mass: 0.6,
            }}
            className="absolute inset-0 rounded-xl border border-gray-200 bg-gray-50 dark:border-slate-700 dark:bg-slate-800/70"
          />
        )}

        <span className="z-10 shrink-0 w-[60px] flex flex-col justify-center leading-tight">
          <span className="text-[13px] font-semibold text-gray-900 dark:text-white whitespace-nowrap">
            {startLabel}
          </span>
          <span className="text-xs text-gray-500 dark:text-slate-400 whitespace-nowrap">
            {endLabel}
          </span>
        </span>

        <span className={`z-10 shrink-0 w-[3px] rounded-full ${barClass}`} />

        <span className="z-10 flex-1 min-w-0 flex flex-col justify-center">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-900 dark:text-white">
            <span className="min-w-0 truncate">
              <HighlightedText text={event.summary || t("noTitle")} query={query} />
            </span>
            {event.status === "cancelled" && (
              <span className="shrink-0 text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-full border border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                {t("cancelled")}
              </span>
            )}
            {isMultiDay && (
              <span
                className={`shrink-0 text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-full border ${dayCountBadgeClasses}`}
              >
                {dayCount}d
              </span>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-gray-500 dark:text-slate-400">
            {DetailIcon && <DetailIcon width={13} height={13} className="shrink-0" />}
            <span className="min-w-0 truncate">{details}</span>
          </span>
        </span>

        {seriesCount ? (
          <span className="z-10 shrink-0 self-center flex items-center gap-1.5 text-gray-500 dark:text-slate-400">
            <span className="text-[10px] leading-none px-1.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700">
              {seriesCount} {seriesCount === 1 ? t("event") : t("events")}
            </span>
            <NextChevron width={9} height={9} />
          </span>
        ) : (
          isActive &&
          !showJoin && (
            <kbd className="z-10 shrink-0 self-center px-1.5 py-0.5 rounded-md border border-gray-300 text-[11px] leading-none text-gray-500 dark:border-slate-600 dark:text-slate-300">
              ↵
            </kbd>
          )
        )}
      </button>

      {/* A sibling of the row rather than inside it: a link can't sit
          inside a button. */}
      {showJoin && (
        <a
          href={event.hangoutLink}
          target="_blank"
          rel="noreferrer"
          title={`${t("join")} · ${event.summary || t("noTitle")}`}
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 z-20 h-8 px-3 flex items-center rounded-lg text-[13px] font-semibold transition-colors ${JOIN_TINT[accentColor] || JOIN_TINT.indigo} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          {t("join")}
        </a>
      )}
    </div>
  );
};

export default SearchEventRow;
