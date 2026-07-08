import React, { useState } from 'react';

import Switch from '../../common/Switch';

export const SCROLL_WITH_TIME_STORAGE_KEY = "scroll_with_time";
export const SCROLL_WITH_TIME_CHANGE_EVENT = "scroll-with-time-change";

const getInitialValue = () => {
  return localStorage.getItem(SCROLL_WITH_TIME_STORAGE_KEY) === "true";
};

const ScrollWithTime = () => {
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
    <div className="space-y-3 pt-2 flex justify-between items-center">
      <div>
        <h2 className="text-sm dark:text-slate-50">Scroll event list</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          Auto scroll event with current time
        </p>
      </div>

      <div>
        <Switch
          id="scroll_with_time"
          onChange={handleChange}
          checked={toggle}
        />
      </div>
    </div>
  );
};

export default ScrollWithTime;
