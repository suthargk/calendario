import dayjs from "dayjs";

import { matchPreset, toCustomRepeat } from "../../../store/services/tasks/taskRecurrence";
import { fill, getCustomSummary, getMonthDayText, getWeekdayName } from "../../CreateEvent/repeatLabels";

const DATE = "YYYY-MM-DD";

// "Sat, Oct 10"
export const formatShortDate = (date, language) =>
  new Intl.DateTimeFormat(language, { weekday: "short", month: "short", day: "numeric" }).format(
    dayjs(date).toDate(),
  );

export const formatClock = (iso, language, timeFormat) =>
  new Intl.DateTimeFormat(language, {
    hour: "numeric",
    minute: "2-digit",
    hour12: timeFormat !== "24",
  }).format(new Date(iso));

// "Today, 7:00 PM", "Tomorrow, 9:00 AM", "Mon, Oct 12, 9:00 AM".
export const formatReminder = (iso, today, language, timeFormat, t) => {
  if (!iso) return null;
  const day = dayjs(iso).format(DATE);
  const dayText =
    day === today
      ? t("today")
      : day === dayjs(today).add(1, "day").format(DATE)
        ? t("tomorrow")
        : formatShortDate(day, language);
  return `${dayText}, ${formatClock(iso, language, timeFormat)}`;
};

// What each preset says beside its name in the Repeat list ("on Sat").
export const presetDetail = (preset, dueDate, t, language) => {
  const due = dayjs(dueDate);
  switch (preset) {
    case "weekdays":
      return `${getWeekdayName(1, language, "short")} – ${getWeekdayName(5, language, "short")}`;
    case "weekly":
      return fill(t("repeatOnDays"), { days: getWeekdayName(due.day(), language, "short") });
    case "monthly":
      return fill(t("repeatOnDay"), { day: due.date() });
    case "yearly":
      return fill(t("repeatOnDate"), {
        date: new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(due.toDate()),
      });
    default:
      return null;
  }
};

const PRESET_TITLE_KEYS = {
  daily: "repeatDaily",
  weekdays: "taskRepeatWeekdays",
  weekly: "repeatTitleWeekly",
  monthly: "repeatTitleMonthly",
  yearly: "repeatTitleYearly",
};

export const presetTitle = (preset, t) => t(PRESET_TITLE_KEYS[preset]);

// The pill on the Repeat row: "Weekly on Sat", or a custom rule's summary
// ("Every 2 weeks, on Monday and Thursday").
export const repeatLabel = (rule, dueDate, t, language) => {
  const preset = matchPreset(rule, dueDate);
  if (!preset) return null;
  if (preset === "custom") return getCustomSummary(toCustomRepeat(rule, dueDate), dueDate, t, language);
  const detail = presetDetail(preset, dueDate, t, language);
  return detail ? `${presetTitle(preset, t)} ${detail}` : presetTitle(preset, t);
};

export { getMonthDayText };
