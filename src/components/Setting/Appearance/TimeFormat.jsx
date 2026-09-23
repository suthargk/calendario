import React, { useContext, useEffect, useMemo, useState } from "react";

import { AccentColorContext } from "../../../App";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import {
  borderColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../../color";
import { useTranslation } from "../../../i18n";
import { setStorageValue } from "../../../store/services/storage";
import {
  getStoredTimeFormat,
  TIME_FORMAT_CHANGE_EVENT,
  TIME_FORMAT_STORAGE_KEY,
} from "../../../utils/timeFormat";
import Select from "../../common/Select";
import {
  SHOW_CURRENT_TIME_CHANGE_EVENT,
  SHOW_CURRENT_TIME_STORAGE_KEY,
} from "./ShowCurrentTime";
import ToolTip from "../../common/ToolTip";

export { TIME_FORMAT_STORAGE_KEY, TIME_FORMAT_CHANGE_EVENT };

const buildTimeFormatOptions = (t) => [
  { value: "12", label: t("twelveHourTime") },
  { value: "24", label: t("twentyFourHourTime") },
];

const formatPreview = (format) => {
  const date = new Date();
  const is24 = format === "24";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: !is24,
  }).format(date);
};

const TimeFormat = () => {
  const { accentColor } = useContext(AccentColorContext);
  const { t } = useTranslation();
  const timeFormatOptions = useMemo(() => buildTimeFormatOptions(t), [t]);
  const [format, setFormat] = useState(getStoredTimeFormat);
  const [showCurrentTime, setShowCurrentTime] = useState(() => {
    const stored = localStorage.getItem(SHOW_CURRENT_TIME_STORAGE_KEY);
    if (stored === null) return true;
    return stored === "true";
  });
  const [tick, setTick] = useState(0);
  const [onDescriptionHover, setOnDescriptionHover] = useState(false);

  // Recompute preview periodically so it reflects the current time.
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

  const handleChange = (value) => {
    const nextValue = value === "24" ? "24" : "12";
    setFormat(nextValue);
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, nextValue);
    // The popup reads the preference from localStorage (synchronous), but the
    // background service worker has no DOM/localStorage access — it reads
    // this same key from chrome.storage.local to format the toolbar badge.
    setStorageValue(TIME_FORMAT_STORAGE_KEY, nextValue);
    window.dispatchEvent(
      new CustomEvent(TIME_FORMAT_CHANGE_EVENT, { detail: nextValue }),
    );
  };

  if (!showCurrentTime) return null;

  return (
    <div
      className={`space-y-3 pt-2 rounded-md outline-dashed outline-1 ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} py-1.5 px-1.5 -mx-[4px] ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`}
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

        <div className="w-[130px] shrink-0">
          <Select
            value={format}
            label={t("timeFormat")}
            options={timeFormatOptions}
            menuMinWidth={190}
            onChange={handleChange}
          />
        </div>
      </div>

      <div
        className={`rounded-lg border ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} px-1.5 py-1 flex items-center gap-2 text-xs ${textColor[accentColor].darkest} ${textColor[accentColor].darkMode.light}`}
      >
        <TimeClockOutlinedIcon className="w-4 h-4" />
        <span className="font-medium">
          {t("preview")}: {preview}
        </span>
      </div>
    </div>
  );
};

export default TimeFormat;
