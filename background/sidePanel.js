// Tracks which windows currently have Calendario's side panel open, so the
// page launcher's icon can toggle it closed on a second click (chrome.
// sidePanel has no close() method of its own). Kept as a plain in-memory Set
// so the check ahead of chrome.sidePanel.open() below stays synchronous —
// that call is only honored when it runs inside the same synchronous tick as
// the click that triggered it, so it can't be preceded by an await (e.g. on
// chrome.storage) without Chrome silently refusing it once the "user
// gesture" window has passed.
//
// The Set alone would still lose its contents whenever the service worker
// is torn down and restarted (MV3 does this after a bit of idle time, or
// between alarm ticks) even though the panel itself stays open across that
// — so every mutation here also fires off a (not awaited) mirror write to
// chrome.storage.session, and the hydration below repopulates the Set from
// that on every fresh worker startup.
const openSidePanelWindowIds = new Set();
// The live port each open panel holds (see onConnect below), keyed by
// windowId — used to tell the panel to close *itself* via window.close(),
// which is reliable, instead of leaning on setOptions({enabled: false})
// (which sometimes fails to visually close an open panel). Unlike the Set,
// this can't be mirrored to storage: a port only exists in the worker
// instance it connected to. After a worker restart the panel's reconnect
// (see App.jsx) repopulates it within ~300ms.
const sidePanelPorts = new Map();
const sidePanelOpenKey = (windowId) => `calendario_sidepanel_open_${windowId}`;

const markSidePanelOpen = (windowId, isOpen) => {
  if (isOpen) openSidePanelWindowIds.add(windowId);
  else openSidePanelWindowIds.delete(windowId);
  chrome.storage.session
    .set({ [sidePanelOpenKey(windowId)]: isOpen })
    .catch(() => {});
};

chrome.storage.session.get(null).then((items) => {
  Object.entries(items).forEach(([key, value]) => {
    const match = /^calendario_sidepanel_open_(\d+)$/.exec(key);
    if (match && value) openSidePanelWindowIds.add(Number(match[1]));
  });
});

// Secondary signal, for the panel being closed by means *other* than the
// launcher (the panel's own close affordance, or the toolbar toggle) — the
// port each side panel instance opens on mount (see the matching
// chrome.runtime.connect in App.jsx) disconnects when that happens, which is
// what corrects the stored flag back to closed in that case.
chrome.runtime.onConnect.addListener((port) => {
  const match = /^calendario_sidepanel_(\d+)$/.exec(port.name);
  if (!match) return;

  const windowId = Number(match[1]);
  markSidePanelOpen(windowId, true);
  sidePanelPorts.set(windowId, port);

  port.onDisconnect.addListener(() => {
    // Only clear state if this port is still the current one for the window
    // — a panel reload connects its new context's port before the old one's
    // disconnect fires, and unconditionally marking closed here would wipe
    // the fresh registration.
    if (sidePanelPorts.get(windowId) === port) {
      sidePanelPorts.delete(windowId);
      markSidePanelOpen(windowId, false);
    }
  });
});

// The page launcher (content-script.js) can't call chrome.sidePanel itself —
// that API isn't exposed to content scripts — so it messages here instead.
// sidePanel.open() must run in response to a user gesture; the click that
// triggered this message still counts as one — see the comment above
// openSidePanelWindowIds for why nothing here can await before that call.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    message?.type !== "CALENDARIO_OPEN_SIDE_PANEL" ||
    !chrome.sidePanel ||
    !sender.tab?.id
  ) {
    return;
  }

  const { id: tabId, windowId } = sender.tab;
  const isOpen = openSidePanelWindowIds.has(windowId);
  sendResponse({ action: isOpen ? "closed" : "opened" });

  if (isOpen) {
    // No chrome.sidePanel.close() exists. Preferred close: tell the panel
    // over its own port to call window.close() on itself, which closes a
    // side panel reliably. The setOptions({enabled: false}) fallback (only
    // used when no port is registered, e.g. the sliver between a worker
    // restart and the panel's reconnect) is documented to close a shown
    // panel but in practice sometimes doesn't take visual effect.
    //
    // Deliberately NOT calling markSidePanelOpen(false) here either way:
    // doing so optimistically (before the close is confirmed) is what
    // caused the "second click does nothing, third click reloads" bug — if
    // the close lagged, the tracked state said "closed" while the panel was
    // still shown, so the next click took the *open* branch and re-enabled
    // the still-open panel with the same path, forcing a reload instead of
    // a close. The port's onDisconnect listener above is the only place
    // that flips this to false, since that fires exactly when the panel
    // really has closed — until then, a repeat click just retries the close
    // instead of drifting out of sync with reality.
    const panelPort = sidePanelPorts.get(windowId);
    if (panelPort) {
      try {
        panelPort.postMessage({ type: "CALENDARIO_CLOSE_SIDE_PANEL" });
      } catch (error) {
        console.error("Calendario: failed to message side panel", error);
      }
    } else {
      chrome.sidePanel
        .setOptions({ tabId, enabled: false })
        .catch((error) =>
          console.error("Calendario: failed to close side panel", error),
        );
    }
  } else {
    markSidePanelOpen(windowId, true);
    const popupPath = chrome.runtime.getManifest().action?.default_popup;
    // Both fired synchronously here, back to back with no await between
    // them (or before them) — chrome.sidePanel.open() is only honored
    // inside the same tick as the click that triggered this message; see
    // the comment above openSidePanelWindowIds.
    chrome.sidePanel
      .setOptions({ tabId, enabled: true, path: `${popupPath}?view=sidepanel` })
      .catch((error) =>
        console.error("Calendario: failed to re-enable side panel", error),
      );
    chrome.sidePanel.open({ tabId }).catch((error) => {
      console.error("Calendario: failed to open side panel", error);
      markSidePanelOpen(windowId, false);
    });
  }
});
