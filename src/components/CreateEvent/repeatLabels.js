import dayjs from "dayjs";

import { getWeekdayOrdinal, REPEAT_TYPES, WEEK_ORDER } from "../../utils/eventRecurrence";

const ORDINAL_KEYS = ["ordinalFirst", "ordinalSecond", "ordinalThird", "ordinalFourth"];

export const fill = (template, values) =>
  template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

// Jan 1, 2023 was a Sunday, so day 0 lines up with dayjs().day().
export const getWeekdayName = (day, language, weekday = "long") =>
  new Intl.DateTimeFormat(language, { weekday }).format(new Date(2023, 0, 1 + day));

// Two letters for the weekday pills ("Mo Tu We"), which keeps Tuesday and
// Thursday apart. Other languages' short names don't survive being cut to
// two characters ("seg"/"sex", Devanagari), so they're used whole.
export const getWeekdayAbbr = (day, language) => {
  const short = getWeekdayName(day, language, "short").replace(/\.$/, "");
  return language === "en" ? short.slice(0, 2) : short;
};

export const getNthWeekdayText = (start, t, language) => {
  const { n } = getWeekdayOrdinal(start);
  const ordinal = t(n === 5 ? "ordinalLast" : ORDINAL_KEYS[n - 1]);
  return `${ordinal} ${getWeekdayName(start.day(), language)}`;
};

const PRESET_TITLE_KEYS = {
  [REPEAT_TYPES.NONE]: "repeatNone",
  [REPEAT_TYPES.DAILY]: "repeatDaily",
  [REPEAT_TYPES.WEEKLY]: "repeatTitleWeekly",
  [REPEAT_TYPES.MONTHLY_NTH]: "repeatTitleMonthly",
  [REPEAT_TYPES.MONTHLY_LAST]: "repeatTitleMonthly",
  [REPEAT_TYPES.YEARLY]: "repeatTitleYearly",
  [REPEAT_TYPES.WEEKDAYS]: "repeatTitleWeekdays",
  [REPEAT_TYPES.CUSTOM]: "repeatTitleCustom",
};

// The repeat list's short name for a preset ("Weekly")...
export const getPresetTitle = (type, t) => t(PRESET_TITLE_KEYS[type]);

// ...and the sentence under it ("Repeats every week on Sunday").
export const getPresetDescription = (type, startDate, t, language) => {
  const start = dayjs(startDate);
  const weekday = getWeekdayName(start.day(), language);

  switch (type) {
    case REPEAT_TYPES.DAILY:
      return t("repeatDescDaily");
    case REPEAT_TYPES.WEEKLY:
      return fill(t("repeatDescWeekly"), { day: weekday });
    case REPEAT_TYPES.MONTHLY_NTH:
      return fill(t("repeatDescMonthly"), {
        when: getNthWeekdayText(start, t, language),
      });
    case REPEAT_TYPES.MONTHLY_LAST:
      return fill(t("repeatDescMonthly"), { when: `${t("ordinalLast")} ${weekday}` });
    case REPEAT_TYPES.YEARLY:
      return fill(t("repeatDescYearly"), {
        date: new Intl.DateTimeFormat(language, {
          month: "long",
          day: "numeric",
        }).format(start.toDate()),
      });
    case REPEAT_TYPES.WEEKDAYS:
      return t("repeatDescWeekdays");
    case REPEAT_TYPES.CUSTOM:
      return t("repeatDescCustom");
    default:
      return t("repeatDescNone");
  }
};

export const getPresetLabel = (type, startDate, t, language) => {
  const start = dayjs(startDate);
  const weekday = getWeekdayName(start.day(), language);

  switch (type) {
    case REPEAT_TYPES.DAILY:
      return t("repeatDaily");
    case REPEAT_TYPES.WEEKLY:
      return fill(t("repeatWeeklyOn"), { day: weekday });
    case REPEAT_TYPES.MONTHLY_NTH:
      return fill(t("repeatMonthlyOn"), {
        when: getNthWeekdayText(start, t, language),
      });
    case REPEAT_TYPES.MONTHLY_LAST:
      return fill(t("repeatMonthlyOn"), {
        when: `${t("ordinalLast")} ${weekday}`,
      });
    case REPEAT_TYPES.YEARLY:
      return fill(t("repeatYearlyOn"), {
        date: new Intl.DateTimeFormat(language, {
          month: "long",
          day: "numeric",
        }).format(start.toDate()),
      });
    case REPEAT_TYPES.WEEKDAYS:
      return t("repeatWeekdays");
    case REPEAT_TYPES.CUSTOM:
      return t("repeatCustom");
    default:
      return t("repeatNone");
  }
};

export const getUnitLabel = (unit, count, t) =>
  t(`unit${unit[0].toUpperCase()}${unit.slice(1)}${count === 1 ? "" : "s"}`);

const formatList = (items, language) =>
  new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(items);

export const getMonthName = (date, language) =>
  new Intl.DateTimeFormat(language, { month: "long" }).format(date.toDate());

// "October 21"
export const getMonthDayText = (date, language) =>
  new Intl.DateTimeFormat(language, { month: "long", day: "numeric" }).format(date.toDate());

// "Every day", "Every 2 weeks" — the unit agrees with the number.
export const getEveryText = (interval, unit, t) => {
  const label = getUnitLabel(unit, interval, t);
  return interval === 1
    ? fill(t("repeatEveryOne"), { unit: label })
    : fill(t("repeatEveryMany"), { n: interval, unit: label });
};

// "the fourth Wednesday", or "the last Wednesday" for the explicit
// last-weekday pattern (Outlook-only; distinct from the nth-weekday one,
// which already collapses to "last" itself when the start date happens to
// be a month's 5th occurrence of its weekday).
const getWhenText = (custom, start, t, language) =>
  custom.pattern === "lastWeekday"
    ? `${t("ordinalLast")} ${getWeekdayName(start.day(), language)}`
    : getNthWeekdayText(start, t, language);

const getPatternText = (custom, start, t, language) => {
  const isWeekdayPattern = custom.pattern !== "date";

  if (custom.unit === "month") {
    if (isWeekdayPattern) {
      return fill(t("repeatOnThe"), { when: getWhenText(custom, start, t, language) });
    }
    return fill(t(custom.missingDate === "last" && start.date() > 28 ? "repeatOnDayOrLast" : "repeatOnDay"), {
      day: start.date(),
    });
  }

  // year
  if (isWeekdayPattern) {
    return fill(t("repeatOnTheOfMonth"), {
      when: getWhenText(custom, start, t, language),
      month: getMonthName(start, language),
    });
  }
  const date = getMonthDayText(start, language);
  return fill(t("repeatOnDate"), { date });
};

// "Every 2 weeks, on Monday and Wednesday · Until Dec 31, 2026"
export const getCustomSummary = (custom, startDate, t, language) => {
  const start = dayjs(startDate);
  // An emptied interval field reads as 1 until the user types another number.
  const parts = [getEveryText(Number(custom.interval) || 1, custom.unit, t)];

  if (custom.unit === "week") {
    const days = WEEK_ORDER.filter((day) => custom.weekdays.includes(day)).map((day) =>
      getWeekdayName(day, language),
    );
    if (days.length) parts.push(fill(t("repeatOnDays"), { days: formatList(days, language) }));
  }
  if (custom.unit === "month" || custom.unit === "year") {
    parts.push(getPatternText(custom, start, t, language));
  }

  const summary = parts.join(", ");

  if (custom.ends === "on") {
    const date = new Intl.DateTimeFormat(language, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(dayjs(custom.endsOn).toDate());
    return `${summary} · ${fill(t("repeatUntil"), { date })}`;
  }
  if (custom.ends === "after") {
    const key = custom.count === 1 ? "repeatTimeOne" : "repeatTimes";
    return `${summary} · ${fill(t(key), { n: custom.count })}`;
  }
  return summary;
};

export const getRepeatLabel = (repeat, startDate, t, language) =>
  repeat.type === REPEAT_TYPES.CUSTOM
    ? getCustomSummary(repeat.custom, startDate, t, language)
    : getPresetLabel(repeat.type, startDate, t, language);
