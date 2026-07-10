import { useEffect, useState } from "react";

import {
  EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT,
  getExpandMultipleEventsValue,
} from "../components/Setting/Appearance/ExpandMultipleEvents";

const useExpandMultipleEvents = () => {
  const [shouldExpandMultipleEvents, setShouldExpandMultipleEvents] =
    useState(getExpandMultipleEventsValue);

  useEffect(() => {
    const handler = (event) => {
      setShouldExpandMultipleEvents(Boolean(event.detail));
    };

    window.addEventListener(EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT, handler);
    return () =>
      window.removeEventListener(EXPAND_MULTIPLE_EVENTS_CHANGE_EVENT, handler);
  }, []);

  return shouldExpandMultipleEvents;
};

export default useExpandMultipleEvents;
