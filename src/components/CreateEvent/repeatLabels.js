import dayjs from "dayjs";

import { getWeekdayOrdinal, REPEAT_TYPES } from "../../utils/eventRecurrence";

const ORDINAL_KEYS = ["ordinalFirst", "ordinalSecond", "ordinalThird", "ordinalFourth"];

export const fill = (template, values) =>
  template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

// Jan 1, 2023 was a Sunday, so day 0 lines up with dayjs().day().
export const getWeekdayName = (day, language, weekday = "long") =>
  new Intl.DateTimeFormat(language, { weekday }).format(new Date(2023, 0, 1 + day));

const getNthWeekdayText = (start, t, language) => {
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

// "Every 2 weeks on Mon, Wed, until Dec 31, 2026"
export const getCustomSummary = (custom, startDate, t, language) => {
  const start = dayjs(startDate);
  const unit = getUnitLabel(custom.unit, custom.interval, t);
  const parts = [
    custom.interval === 1
      ? fill(t("repeatEveryOne"), { unit })
      : fill(t("repeatEveryMany"), { n: custom.interval, unit }),
  ];

  if (custom.unit === "week") {
    const days = [...custom.weekdays]
      .sort((a, b) => a - b)
      .map((day) => getWeekdayName(day, language, "short"))
      .join(", ");
    parts.push(fill(t("repeatOnDays"), { days }));
  }
  if (custom.unit === "month") {
    parts.push(
      custom.monthlyMode === "nthWeekday"
        ? fill(t("repeatOnThe"), { when: getNthWeekdayText(start, t, language) })
        : fill(t("repeatOnDay"), { day: start.date() }),
    );
  }
  if (custom.ends === "on") {
    const date = new Intl.DateTimeFormat(language, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(dayjs(custom.endsOn).toDate());
    parts.push(fill(t("repeatUntil"), { date }));
  }
  if (custom.ends === "after") {
    parts.push(fill(t("repeatTimes"), { n: custom.count }));
  }

  return parts.join(", ");
};

export const getRepeatLabel = (repeat, startDate, t, language) =>
  repeat.type === REPEAT_TYPES.CUSTOM
    ? getCustomSummary(repeat.custom, startDate, t, language)
    : getPresetLabel(repeat.type, startDate, t, language);
