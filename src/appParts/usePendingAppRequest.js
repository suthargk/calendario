import { useEffect, useRef } from "react";

import { notesToHtml } from "../components/AskAI/logic/askForms";

// Mirrors PENDING_APP_REQUEST_KEY in background/openEvent.js.
const PENDING_APP_REQUEST_KEY = "pending_app_request";
// A request older than this was for a popup/panel that never opened.
const MAX_REQUEST_AGE_MS = 60 * 1000;

// Requests the background worker leaves before opening the app — text from
// the right-click "Add to Calendario" or the "cal" address-bar keyword
// (background/quickAdd.js). Picked up once on mount, the popup being a fresh
// page each time, and live afterwards for a side panel that is already open.
// Each request is removed as it's read, so it runs exactly once.
export default function usePendingAppRequest(onRequest) {
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return undefined;

    const consume = (request) => {
      if (!request) return;
      chrome.storage.local.remove(PENDING_APP_REQUEST_KEY);
      if (Date.now() - request.at > MAX_REQUEST_AGE_MS) return;
      onRequestRef.current(request);
    };

    chrome.storage.local.get(PENDING_APP_REQUEST_KEY, (result) => consume(result?.[PENDING_APP_REQUEST_KEY]));

    const onChanged = (changes, areaName) => {
      if (areaName === "local" && PENDING_APP_REQUEST_KEY in changes) {
        consume(changes[PENDING_APP_REQUEST_KEY].newValue);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);
}

// The new event the create sheet starts with when no AI is set up: the
// first line as the title, and the rest (plus where it came from) as notes.
export const quickAddPrefill = ({ text, pageUrl }) => {
  const [first, ...rest] = text.split(/\r?\n/).map((line) => line.trim());
  const title = first.length > 120 ? `${first.slice(0, 117)}…` : first;
  const notes = [first.length > 120 ? first : "", ...rest].filter(Boolean).join("\n");
  return {
    title,
    description: notesToHtml([notes, pageUrl].filter(Boolean).join("\n\n")),
  };
};
