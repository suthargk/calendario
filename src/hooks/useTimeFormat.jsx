import { useEffect, useState } from "react";

import { TIME_FORMAT_CHANGE_EVENT } from "../components/Setting/Appearance/TimeFormat";
import { getStoredTimeFormat } from "../utils/timeFormat";

const useTimeFormat = () => {
  const [timeFormat, setTimeFormat] = useState(getStoredTimeFormat);

  useEffect(() => {
    const handler = (event) => {
      const nextValue = event.detail;
      setTimeFormat(
        nextValue === "24" || nextValue === "12" || nextValue === "system"
          ? nextValue
          : "system",
      );
    };

    window.addEventListener(TIME_FORMAT_CHANGE_EVENT, handler);
    return () => window.removeEventListener(TIME_FORMAT_CHANGE_EVENT, handler);
  }, []);

  return timeFormat;
};

export default useTimeFormat;
