import React, { useState } from 'react';

import { useTranslation } from '../../../i18n';
import Switch from '../../common/Switch';
import ScrollPreview from './ScrollPreview';

export const SCROLL_WITH_TIME_STORAGE_KEY = "scroll_with_time";
export const SCROLL_WITH_TIME_CHANGE_EVENT = "scroll-with-time-change";

const getInitialValue = () => {
  return localStorage.getItem(SCROLL_WITH_TIME_STORAGE_KEY) === "true";
};

const ScrollWithTime = () => {
  const { t } = useTranslation();
  const [toggle, setToggle] = useState(getInitialValue);

  const handleChange = () => {
    const nextValue = !toggle;

    setToggle(nextValue);
    localStorage.setItem(SCROLL_WITH_TIME_STORAGE_KEY, String(nextValue));
    window.dispatchEvent(
      new CustomEvent(SCROLL_WITH_TIME_CHANGE_EVENT, {
        detail: nextValue,
      })
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-sm dark:text-slate-50">{t("scrollEventList")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {t("scrollEventListDescription")}
          </p>
        </div>

        <div className="shrink-0">
          <Switch
            id="scroll_with_time"
            onChange={handleChange}
            checked={toggle}
          />
        </div>
      </div>

      <ScrollPreview enabled={toggle} />
    </div>
  );
};

export default ScrollWithTime;
