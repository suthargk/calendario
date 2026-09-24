import React, { useState } from "react";

import { useTranslation } from "../../../i18n";
import Switch from "../../common/Switch";
import TimeFormat from "./TimeFormat";

export const SHOW_CURRENT_TIME_STORAGE_KEY = "show_current_time";
export const SHOW_CURRENT_TIME_CHANGE_EVENT = "show-current-time-change";

const getInitialValue = () => {
  // default: visible
  const stored = localStorage.getItem(SHOW_CURRENT_TIME_STORAGE_KEY);
  if (stored === null) return true;
  return stored === "true";
};

const ShowCurrentTime = () => {
  const { t } = useTranslation();
  const [toggle, setToggle] = useState(getInitialValue);

  const handleChange = () => {
    const nextValue = !toggle;

    setToggle(nextValue);
    localStorage.setItem(SHOW_CURRENT_TIME_STORAGE_KEY, String(nextValue));
    window.dispatchEvent(
      new CustomEvent(SHOW_CURRENT_TIME_CHANGE_EVENT, {
        detail: nextValue,
      }),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-sm dark:text-slate-50">{t("showCurrentTime")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {t("showCurrentTimeDescription")}
          </p>
        </div>

        <div className="shrink-0">
          <Switch
            id="show_current_time"
            onChange={handleChange}
            checked={toggle}
          />
        </div>
      </div>
      <TimeFormat />
    </div>
  );
};

export default ShowCurrentTime;
