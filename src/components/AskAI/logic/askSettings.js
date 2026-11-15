import { LANGUAGE_CHANGE_EVENT, LANGUAGE_STORAGE_KEY, languageOptions } from "../../../i18n";
import { setStorageValue } from "../../../store/services/storage";
import { mirrorThemePreference } from "../../../utils/themePreference";
import { TIME_FORMAT_CHANGE_EVENT, TIME_FORMAT_STORAGE_KEY } from "../../../utils/timeFormat";
import { OPEN_MODE_CHANGE_EVENT, OPEN_MODE_STORAGE_KEY } from "../../Setting/Appearance/OpenMode";
import { REMINDER_NOTIFICATIONS_ENABLED_KEY } from "../../Setting/Appearance/ReminderNotifications";
import {
  SHOW_CURRENT_TIME_CHANGE_EVENT,
  SHOW_CURRENT_TIME_STORAGE_KEY,
} from "../../Setting/Appearance/ShowCurrentTime";
import { getTimelinePrefs, updateTimelinePrefs } from "../../Setting/Appearance/timelinePrefs";
import { TIMELINE_VIEW_CHANGE_EVENT, TIMELINE_VIEW_STORAGE_KEY } from "../../Setting/Appearance/TimelineView";

// Settings Ask can change, each written the way its own Settings control
// writes it (same storage keys, same change events), so every open view
// follows. applySetting resolves { label, value, undo } or null when the
// value isn't one the setting takes.

export const ACCENTS = ["blue", "rose", "green", "teal", "indigo", "violet", "orange"];

const on = (value) => ["on", "true", "yes", "1", "show", "enable", "enabled"].includes(value);
const off = (value) => ["off", "false", "no", "0", "hide", "disable", "disabled"].includes(value);
const toggleValue = (value) => (on(value) ? true : off(value) ? false : null);

const readBool = (key, fallback) => {
  const stored = localStorage.getItem(key);
  return stored === null ? fallback : stored === "true";
};

const setTheme = (theme) => {
  if (theme === "system") localStorage.removeItem("theme");
  else localStorage.theme = theme;
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  mirrorThemePreference();
};

const setBoolSetting = (storageKey, event, value) => {
  localStorage.setItem(storageKey, String(value));
  window.dispatchEvent(new CustomEvent(event, { detail: value }));
};

const setLanguage = (value) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, value);
  window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: value }));
};

const setTimeFormat = (value) => {
  localStorage.setItem(TIME_FORMAT_STORAGE_KEY, value);
  setStorageValue(TIME_FORMAT_STORAGE_KEY, value);
  window.dispatchEvent(new CustomEvent(TIME_FORMAT_CHANGE_EVENT, { detail: value }));
};

const setOpenMode = async (value) => {
  localStorage.setItem(OPEN_MODE_STORAGE_KEY, value);
  await setStorageValue(OPEN_MODE_STORAGE_KEY, value);
  window.dispatchEvent(new CustomEvent(OPEN_MODE_CHANGE_EVENT, { detail: value }));
};

const nearest = (options, number) =>
  options.reduce((best, option) => (Math.abs(option - number) < Math.abs(best - number) ? option : best));

export const applySetting = async ({ key, value }, { accentColor, setAccentColor, reminderPopups }) => {
  switch (key) {
    case "theme": {
      if (!["system", "light", "dark"].includes(value)) return null;
      const previous = localStorage.getItem("theme") || "system";
      setTheme(value);
      return { value, undo: () => setTheme(previous) };
    }
    case "accent": {
      if (!ACCENTS.includes(value)) return null;
      const previous = accentColor;
      setAccentColor(value);
      localStorage.setItem("accent_color", value);
      return {
        value,
        undo: () => {
          setAccentColor(previous);
          localStorage.setItem("accent_color", previous);
        },
      };
    }
    case "language": {
      const option = languageOptions.find((item) => item.value.toLowerCase() === value);
      if (!option) return null;
      const previous = localStorage.getItem(LANGUAGE_STORAGE_KEY) || "en";
      setLanguage(option.value);
      return { value: option.title, undo: () => setLanguage(previous) };
    }
    case "time_format": {
      const next = value.startsWith("24") ? "24" : value.startsWith("12") ? "12" : null;
      if (!next) return null;
      const previous = localStorage.getItem(TIME_FORMAT_STORAGE_KEY) || "12";
      setTimeFormat(next);
      return { value: next, undo: () => setTimeFormat(previous) };
    }
    case "show_clock":
    case "timeline": {
      const next = toggleValue(value);
      if (next === null) return null;
      const [storageKey, event] =
        key === "show_clock"
          ? [SHOW_CURRENT_TIME_STORAGE_KEY, SHOW_CURRENT_TIME_CHANGE_EVENT]
          : [TIMELINE_VIEW_STORAGE_KEY, TIMELINE_VIEW_CHANGE_EVENT];
      const previous = readBool(storageKey, false);
      setBoolSetting(storageKey, event, next);
      return { value: next, undo: () => setBoolSetting(storageKey, event, previous) };
    }
    case "reminder_popups": {
      const next = toggleValue(value);
      if (next === null) return null;
      const previous = reminderPopups;
      await setStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, next);
      return { value: next, undo: () => setStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, previous) };
    }
    case "open_mode": {
      const next = value.includes("side") ? "sidepanel" : value.includes("pop") ? "popup" : null;
      if (!next) return null;
      const previous = localStorage.getItem(OPEN_MODE_STORAGE_KEY) || "sidepanel";
      await setOpenMode(next);
      return { value: next, undo: () => setOpenMode(previous) };
    }
    case "timeline_zoom":
    case "timeline_days":
    case "working_hours":
    case "buffer":
    case "color_by": {
      const previous = getTimelinePrefs();
      let patch = null;
      let shown = value;
      if (key === "timeline_zoom" && ["compact", "normal", "comfortable"].includes(value)) patch = { zoom: value };
      if (key === "timeline_days" && ["1", "2", "3"].includes(value)) patch = { days: Number(value) };
      if (key === "color_by" && ["event", "calendar"].includes(value)) patch = { colorBy: value };
      if (key === "buffer" && /^\d+$/.test(value)) {
        const minutes = nearest([0, 5, 10, 15], Number(value));
        patch = { bufferMinutes: minutes };
        shown = String(minutes);
      }
      if (key === "working_hours") {
        const match = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(value);
        const start = match && Number(match[1]);
        const end = match && Number(match[2]);
        if (match && start >= 0 && end <= 24 && end > start) {
          patch = { workingHours: { enabled: true, start, end } };
        }
      }
      if (!patch) return null;
      updateTimelinePrefs(patch);
      return { value: shown, undo: () => updateTimelinePrefs(previous) };
    }
    default:
      return null;
  }
};
