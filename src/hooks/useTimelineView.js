import { useEffect, useState } from "react";

import {
  getTimelineViewValue,
  TIMELINE_VIEW_CHANGE_EVENT,
} from "../components/Setting/Appearance/TimelineView";

const useTimelineView = () => {
  const [isTimelineView, setIsTimelineView] = useState(getTimelineViewValue);

  useEffect(() => {
    const handler = (event) => setIsTimelineView(Boolean(event.detail));

    window.addEventListener(TIMELINE_VIEW_CHANGE_EVENT, handler);
    return () =>
      window.removeEventListener(TIMELINE_VIEW_CHANGE_EVENT, handler);
  }, []);

  return isTimelineView;
};

export default useTimelineView;
