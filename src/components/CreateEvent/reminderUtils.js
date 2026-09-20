import { MAX_REMINDER_MINUTES } from "./createEventForm";
import { fill, getUnitLabel } from "./repeatLabels";

export const REMINDER_UNITS = [
  { unit: "minute", minutes: 1 },
  { unit: "hour", minutes: 60 },
  { unit: "day", minutes: 1440 },
  { unit: "week", minutes: 10080 },
];

export const REMINDER_PRESETS = [10, 30, 60, 1440, 10080];

// Largest unit that divides the value evenly: 1440 -> 1 day, 90 -> 90 min.
export const splitMinutes = (minutes) => {
  const unit = [...REMINDER_UNITS]
    .reverse()
    .find((candidate) => minutes % candidate.minutes === 0 && minutes >= candidate.minutes);
  const { unit: name, minutes: size } = unit || REMINDER_UNITS[0];
  return { value: minutes / size, unit: name };
};

export const toMinutes = (value, unit) =>
  value * REMINDER_UNITS.find((candidate) => candidate.unit === unit).minutes;

export const isValidReminderMinutes = (minutes) =>
  Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_REMINDER_MINUTES;

export const formatReminder = (minutes, t) => {
  if (minutes === 0) return t("reminderAtStart");
  const { value, unit } = splitMinutes(minutes);
  return fill(t("reminderBefore"), {
    amount: `${value} ${getUnitLabel(unit, value, t)}`,
  });
};
