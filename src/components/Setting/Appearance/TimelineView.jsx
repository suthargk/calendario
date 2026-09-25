import { useState } from "react";

import { useTranslation } from "../../../i18n";
import Switch from "../../common/Switch";
import TimelineViewPreview from "./TimelineViewPreview";

export const TIMELINE_VIEW_STORAGE_KEY = "timeline_view";
export const TIMELINE_VIEW_CHANGE_EVENT = "timeline-view-change";

export const getTimelineViewValue = () => {
  // default: on, until the user picks otherwise
  const stored = localStorage.getItem(TIMELINE_VIEW_STORAGE_KEY);
  if (stored === null) return true;
  return stored === "true";
};

const TimelineView = () => {
  const { t } = useTranslation();
  const [toggle, setToggle] = useState(getTimelineViewValue);

  const handleChange = () => {
    const nextValue = !toggle;

    setToggle(nextValue);
    localStorage.setItem(TIMELINE_VIEW_STORAGE_KEY, String(nextValue));
    window.dispatchEvent(
      new CustomEvent(TIMELINE_VIEW_CHANGE_EVENT, { detail: nextValue }),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-sm dark:text-slate-50">{t("timelineView")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {toggle ? t("timelineViewDescriptionOn") : t("timelineViewDescriptionOff")}
          </p>
        </div>

        <div className="shrink-0">
          <Switch id="timeline_view" onChange={handleChange} checked={toggle} />
        </div>
      </div>

      <TimelineViewPreview enabled={toggle} />
    </div>
  );
};

export default TimelineView;
