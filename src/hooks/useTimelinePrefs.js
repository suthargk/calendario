import { useEffect, useState } from "react";

import {
  getTimelinePrefs,
  TIMELINE_PREFS_CHANGE_EVENT,
} from "../components/Setting/Appearance/timelinePrefs";

const useTimelinePrefs = () => {
  const [prefs, setPrefs] = useState(getTimelinePrefs);

  useEffect(() => {
    const handler = (event) => setPrefs(event.detail || getTimelinePrefs());

    window.addEventListener(TIMELINE_PREFS_CHANGE_EVENT, handler);
    return () => window.removeEventListener(TIMELINE_PREFS_CHANGE_EVENT, handler);
  }, []);

  return prefs;
};

export default useTimelinePrefs;
