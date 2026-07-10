import React, { useState } from 'react';

import { useTranslation } from '../../../i18n';
import Switch from '../../common/Switch';

export const EXPAND_MULTIPLE_EVENTS_STORAGE_KEY = "expand_multiple_events";
export const EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT = "expand-multiple-events-change";

export const getExpandMultipleEventsValue = () => {
  return localStorage.getItem(EXPAND_MULTIPLE_EVENTS_STORAGE_KEY) === "true";
};

const ExpandMultipleEvents = () => {
  const { t } = useTranslation();
  const [toggle, setToggle] = useState(getExpandMultipleEventsValue);

  const handleChange = () => {
    const nextValue = !toggle;

    setToggle(nextValue);
    localStorage.setItem(EXPAND_MULTIPLE_EVENTS_STORAGE_KEY, String(nextValue));
    window.dispatchEvent(
      new CustomEvent(EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT, {
        detail: nextValue,
      })
    );
  };

  return (
    <div className="space-y-3 pt-2 flex justify-between items-center">
      <div>
        <h2 className="text-sm dark:text-slate-50">
          {t("expandMultipleEvents")}
        </h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("expandMultipleEventsDescription")}
        </p>
      </div>

      <div>
        <Switch
          id="expand_multiple_events"
          onChange={handleChange}
          checked={toggle}
        />
      </div>
    </div>
  );
};

export default ExpandMultipleEvents;
