import { useEffect, useRef } from "react";

import { isSidePanelView } from "./sidePanelView";

// The side panel shares the browser window with the underlying page, so
// opening it doesn't move input focus the way a popup's own window does
// natively — without this, keydown listeners (e.g. CalendarApp's Cmd/Ctrl+K
// search shortcut) never fire because the page still holds focus.
// tabIndex={-1} + focus() (applied by the caller via sidePanelRootRef) keeps
// it out of the Tab order otherwise.
//
// Also lets the background worker know this window's side panel is open
// (and, via the port's disconnect, when it closes) so the page launcher's
// icon can toggle it closed on a second click — see the port connection this
// pairs with in background.js. Keyed by windowId in the port name since a
// side panel is a per-window surface, not a per-tab one; window.getCurrent
// still resolves correctly from a side panel (unlike tabs.getCurrent, which
// only works inside an actual tab).
export default function useSidePanelPort() {
  const sidePanelRootRef = useRef(null);

  useEffect(() => {
    if (isSidePanelView) sidePanelRootRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!isSidePanelView || typeof chrome === "undefined" || !chrome.windows) return;

    let port;
    let reconnectTimer;
    let cancelled = false;

    const connect = async () => {
      if (cancelled) return;
      try {
        const { id: windowId } = await chrome.windows.getCurrent();
        if (cancelled) return;
        port = chrome.runtime.connect({ name: `calendario_sidepanel_${windowId}` });
        port.onMessage.addListener((message) => {
          // The launcher's toggle-close: chrome.sidePanel has no close(),
          // and setOptions({enabled: false}) from the worker is unreliable
          // at actually closing an open panel — but the panel closing
          // *itself* always works. See the matching postMessage in
          // background.js's CALENDARIO_OPEN_SIDE_PANEL handler.
          if (message?.type === "CALENDARIO_CLOSE_SIDE_PANEL") window.close();
        });
        port.onDisconnect.addListener(() => {
          // The service worker is ephemeral (MV3 tears it down after a bit
          // of idle time, or between alarm ticks) and can restart with no
          // memory of this panel being open, even though it still visibly
          // is — that's what disconnected this port. Reconnect so the
          // (fresh) worker re-registers this window, instead of leaving the
          // launcher's open/close toggle permanently thinking it's closed.
          if (!cancelled) reconnectTimer = setTimeout(connect, 300);
        });
      } catch (error) {
        console.error("Calendario: failed to register side panel port", error);
      }
    };

    connect();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      port?.disconnect();
    };
  }, []);

  return sidePanelRootRef;
}
