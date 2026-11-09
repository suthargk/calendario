import dayjs from "dayjs";

import { getEventStart } from "./searchUtils";

// One heading per calendar day, as the event lists show it: "TODAY" /
// "TOMORROW" / the weekday name on the left, the date on the right ("Thu, 22
// Oct" for today, "24 Oct" otherwise, with the year once it isn't this
// year's). `labelKey` is set for the translatable relative days, `label`
// otherwise.
export const getDayHeading = (date, language) => {
  const day = dayjs(date);
  const today = dayjs();
  const withYear = day.year() !== today.year() ? { year: "numeric" } : {};

  if (day.isSame(today, "day")) {
    return {
      labelKey: "today",
      date: new Intl.DateTimeFormat(language, {
        weekday: "short",
        day: "numeric",
        month: "short",
        ...withYear,
      }).format(day.toDate()),
    };
  }

  return {
    labelKey: day.isSame(today.add(1, "day"), "day") ? "tomorrow" : null,
    label: new Intl.DateTimeFormat(language, { weekday: "long" }).format(day.toDate()),
    date: new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      ...withYear,
    }).format(day.toDate()),
  };
};

// Splits an already-ordered list into consecutive runs by start day, keeping
// each entry's position in the original list as `index` (what arrow-key
// navigation and the active-row highlight key off). `getEvent` maps an entry
// to its event, for lists of wrappers (series entries) rather than events.
export const groupByDay = (entries, language, getEvent = (entry) => entry) => {
  const groups = [];
  let current = null;

  entries.forEach((entry, index) => {
    const start = getEventStart(getEvent(entry));
    const key = dayjs(start).format("YYYY-MM-DD");
    if (!current || current.key !== key) {
      current = { key, ...getDayHeading(start, language), items: [] };
      groups.push(current);
    }
    current.items.push({ entry, index });
  });

  return groups;
};
