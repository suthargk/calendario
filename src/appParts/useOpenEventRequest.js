import { useEffect, useRef } from "react";

// Mirrors PENDING_OPEN_EVENT_KEY in background/openEvent.js.
const PENDING_OPEN_EVENT_KEY = "pending_open_event";
// A request older than this was for a popup/panel that never opened.
const MAX_REQUEST_AGE_MS = 60 * 1000;

// "Open event" on a reminder card (or a reminder notification) opens the
// extension and leaves {eventId, startMs} in chrome.storage.local. This picks
// it up once on mount — the popup is a fresh page each time it opens — and
// live afterwards, for a side panel that was already open. The request is
// consumed (removed) so it fires exactly once.
export default function useOpenEventRequest(onRequest) {
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;

    const consume = (request) => {
      if (!request) return;
      chrome.storage.local.remove(PENDING_OPEN_EVENT_KEY);
      if (Date.now() - request.at > MAX_REQUEST_AGE_MS) return;
      onRequestRef.current(request);
    };

    chrome.storage.local.get(PENDING_OPEN_EVENT_KEY, (result) =>
      consume(result?.[PENDING_OPEN_EVENT_KEY]),
    );

    const onChanged = (changes, areaName) => {
      if (areaName === "local" && PENDING_OPEN_EVENT_KEY in changes) {
        consume(changes[PENDING_OPEN_EVENT_KEY].newValue);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);
}
