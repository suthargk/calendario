import React, { useEffect, useMemo, useState } from "react";

import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useTranslation } from "../../../i18n";
import DropDown from "../../common/DropDown";
import {
  SHOW_CURRENT_TIME_CHANGE_EVENT,
  SHOW_CURRENT_TIME_STORAGE_KEY,
} from "./ShowCurrentTime";
import ToolTip from "../../common/ToolTip";

export const TIME_FORMAT_STORAGE_KEY = "time_format"; // "system" | "12" | "24"
export const TIME_FORMAT_CHANGE_EVENT = "time-format-change";

const buildTimeFormatOptions = (t) => [
  { id: 1, value: "system", title: t("systemDefault"), default: true },
  { id: 2, value: "12", title: t("twelveHourTime") },
  { id: 3, value: "24", title: t("twentyFourHourTime") },
];

const getInitialValue = () => {
  const stored = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
  return stored === "24" || stored === "12" || stored === "system"
    ? stored
    : "system";
};

const getSystemHourMode = () => {
  const options = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).resolvedOptions();

  // Prefer hourCycle when available (h11/h12 => 12h, h23/h24 => 24h)
  if (options.hourCycle) {
    return options.hourCycle === "h11" || options.hourCycle === "h12"
      ? "12"
      : "24";
  }

  // Fallback: check for AM/PM in formatted parts
  const hasDayPeriod = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
    .formatToParts(new Date())
    .some((p) => p.type === "dayPeriod");

  return hasDayPeriod ? "12" : "24";
};

const formatPreview = (format) => {
  const resolvedFormat = format === "system" ? getSystemHourMode() : format;
  const date = new Date();
  const is24 = resolvedFormat === "24";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: is24 ? false : true,
  }).format(date);
};

const TimeFormat = () => {
  const { t } = useTranslation();
  const timeFormatOptions = useMemo(() => buildTimeFormatOptions(t), [t]);
  const [format, setFormat] = useState(getInitialValue);
  const [showCurrentTime, setShowCurrentTime] = useState(() => {
    const stored = localStorage.getItem(SHOW_CURRENT_TIME_STORAGE_KEY);
    if (stored === null) return true;
    return stored === "true";
  });
  const [tick, setTick] = useState(0);
  const [onDescriptionHover, setOnDescriptionHover] = useState(false);

  // Recompute preview periodically so "System default" can reflect changes.
  const preview = useMemo(() => formatPreview(format), [format, tick]);

  useEffect(() => {
    const handler = (e) => setShowCurrentTime(Boolean(e.detail));
    window.addEventListener(SHOW_CURRENT_TIME_CHANGE_EVENT, handler);
    return () =>
      window.removeEventListener(SHOW_CURRENT_TIME_CHANGE_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!showCurrentTime) return;
    const id = setInterval(() => setTick((t) => (t + 1) % 1000000), 1000);
    return () => clearInterval(id);
  }, [showCurrentTime]);

  const handleChange = (option) => {
    const nextValue =
      option?.value === "24" ||
      option?.value === "12" ||
      option?.value === "system"
        ? option.value
        : "system";
    setFormat(nextValue);
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, nextValue);
    window.dispatchEvent(
      new CustomEvent(TIME_FORMAT_CHANGE_EVENT, { detail: nextValue }),
    );
  };

  if (!showCurrentTime) return null;

  return (
    <div
      className={`space-y-3 pt-2 rounded-md outline-dashed outline-blue-500 dark:outline-blue-300 py-1.5 px-1.5 -mx-[4px] bg-blue-50/40 dark:bg-slate-800/40`}
    >
      <div className="flex justify-between items-start gap-3">
        <div>
          <h2 className="text-sm dark:text-slate-50">{t("timeFormat")}</h2>
          <div
            className="relative"
            onMouseEnter={() => setOnDescriptionHover(true)}
            onMouseLeave={() => setOnDescriptionHover(false)}
          >
            <p className="text-xs cursor-pointer text-gray-600 dark:text-slate-400 truncate max-w-[160px]">
              {t("timeFormatDescription")}
            </p>
            {onDescriptionHover && (
              <ToolTip
                text={t("timeFormatDescription")}
                direction="bottom"
                parentDivClass="left-0 translate-x-0 top-full mt-1"
              />
            )}
          </div>
        </div>

        <div className="min-w-[130px]">
          <DropDown
            options={timeFormatOptions}
            storageKey={TIME_FORMAT_STORAGE_KEY}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 dark:border-slate-600 bg-blue-50/60 dark:bg-slate-800/40 px-1.5 py-1 flex items-center gap-2 text-xs text-blue-700 dark:text-slate-200">
        <TimeClockOutlinedIcon className="w-4 h-4" />
        <span className="font-medium">
          {t("preview")}: {preview}
        </span>
      </div>
    </div>
  );
};

export default TimeFormat;
