// The day timeline's own display preferences, kept together in one
// localStorage entry (read synchronously on first render, like the other
// Appearance settings) and broadcast with a window event on every change.
import { isValidZone } from "../../../utils/secondTimeZone";

export const TIMELINE_PREFS_STORAGE_KEY = "timeline_prefs";
export const TIMELINE_PREFS_CHANGE_EVENT = "timeline-prefs-change";

// Height of one hour on the timeline for each zoom level, smallest first.
export const ZOOM_LEVELS = ["compact", "normal", "comfortable"];
export const HOUR_PX_BY_ZOOM = { compact: 48, normal: 80, comfortable: 120 };

export const BUFFER_OPTIONS = [0, 5, 10, 15];
export const DAY_OPTIONS = [1, 2, 3];

export const DEFAULT_TIMELINE_PREFS = {
  zoom: "normal",
  // Whole hours; the working day runs from `start` up to (not including) `end`.
  workingHours: { enabled: true, start: 9, end: 17 },
  // Prep time drawn before each event; meetings with less free time than this
  // before them are flagged. 0 turns both off.
  bufferMinutes: 0,
  // "event": each event's own color; "calendar": its calendar's color.
  colorBy: "event",
  // How many days side by side, when the list is wide enough for them.
  days: 1,
  // A second time zone shown under each hour label ("" = off).
  secondZone: "",
};

const clampHour = (value, fallback) =>
  Number.isInteger(value) && value >= 0 && value <= 24 ? value : fallback;

// Whatever is stored is checked field by field, so a missing or stale value
// falls back to its default instead of breaking the timeline.
const sanitize = (stored) => {
  const prefs = { ...DEFAULT_TIMELINE_PREFS, ...stored };
  const hours = { ...DEFAULT_TIMELINE_PREFS.workingHours, ...stored?.workingHours };
  const start = clampHour(hours.start, 9);
  const end = clampHour(hours.end, 17);

  return {
    zoom: ZOOM_LEVELS.includes(prefs.zoom) ? prefs.zoom : DEFAULT_TIMELINE_PREFS.zoom,
    workingHours: {
      enabled: Boolean(hours.enabled),
      start: Math.min(start, end - 1),
      end: Math.max(end, start + 1),
    },
    bufferMinutes: BUFFER_OPTIONS.includes(prefs.bufferMinutes) ? prefs.bufferMinutes : 0,
    colorBy: prefs.colorBy === "calendar" ? "calendar" : "event",
    days: DAY_OPTIONS.includes(prefs.days) ? prefs.days : 1,
    secondZone: isValidZone(prefs.secondZone) ? prefs.secondZone : "",
  };
};

export const getTimelinePrefs = () => {
  try {
    return sanitize(JSON.parse(localStorage.getItem(TIMELINE_PREFS_STORAGE_KEY)) || {});
  } catch {
    return sanitize({});
  }
};

// Merges `patch` into the stored preferences and tells every open view.
export const updateTimelinePrefs = (patch) => {
  const current = getTimelinePrefs();
  const next = sanitize({
    ...current,
    ...patch,
    workingHours: { ...current.workingHours, ...patch.workingHours },
  });
  localStorage.setItem(TIMELINE_PREFS_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(TIMELINE_PREFS_CHANGE_EVENT, { detail: next }));
  return next;
};
