import { useState } from "react";

import useTimelineView from "../../../hooks/useTimelineView";
import { useTranslation } from "../../../i18n";
import Switch from "../../common/Switch";

export const EXPAND_MULTIPLE_EVENTS_STORAGE_KEY = "expand_multiple_events";
export const EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT =
  "expand-multiple-events-change";

export const getExpandMultipleEventsValue = () => {
  return localStorage.getItem(EXPAND_MULTIPLE_EVENTS_STORAGE_KEY) === "true";
};

// Only for the plain list: in Timeline view an event opens in a popup
// rather than expanding in place, so there's nothing for this to change.
const ExpandMultipleEvents = () => {
  const { t } = useTranslation();
  const isTimelineView = useTimelineView();
  const [toggle, setToggle] = useState(getExpandMultipleEventsValue);

  const handleChange = () => {
    const nextValue = !toggle;

    setToggle(nextValue);
    localStorage.setItem(EXPAND_MULTIPLE_EVENTS_STORAGE_KEY, String(nextValue));
    window.dispatchEvent(
      new CustomEvent(EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT, {
        detail: nextValue,
      }),
    );
  };

  if (isTimelineView) return null;

  return (
    <div className="flex justify-between items-start gap-4">
      <div className="min-w-0">
        <h2 className="text-sm dark:text-slate-50">
          {t("expandMultipleEvents")}
        </h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("expandMultipleEventsDescription")}
        </p>
      </div>

      <div className="shrink-0">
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
