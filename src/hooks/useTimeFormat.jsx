import { useEffect, useState } from "react";

import { getStoredTimeFormat, TIME_FORMAT_CHANGE_EVENT } from "../utils/timeFormat";

const useTimeFormat = () => {
  const [timeFormat, setTimeFormat] = useState(getStoredTimeFormat);

  useEffect(() => {
    const handler = (event) =>
      setTimeFormat(event.detail === "24" ? "24" : "12");
    window.addEventListener(TIME_FORMAT_CHANGE_EVENT, handler);
    return () => window.removeEventListener(TIME_FORMAT_CHANGE_EVENT, handler);
  }, []);

  return timeFormat;
};

export default useTimeFormat;
