/* exported applyOpenMode */

// A toolbar click can open either the action popup or the side panel, but
// Chrome decides between them *before* any extension code runs: if a popup
// is set it always wins, and the side panel only opens when
// openPanelOnActionClick is true. So "where does the extension open" is
// implemented by flipping those two switches here whenever the stored
// preference changes, rather than by intercepting the click.
const applyOpenMode = async () => {
  // chrome.sidePanel requires Chrome 114+; on older versions stay a popup.
  if (!chrome.sidePanel) return;

  const mode = await getStorageValue(OPEN_MODE_KEY, DEFAULT_OPEN_MODE);

  // The manifest is the single source of truth for where index.html lives:
  // "./dist/index.html" when the repo root is loaded unpacked during dev,
  // plain "index.html" inside the packaged dist/ build (the build script
  // rewrites it — see scripts/build-extension.js).
  const popupPath = chrome.runtime.getManifest().action?.default_popup;

  try {
    // The ?view=sidepanel param is how the (shared) index.html knows to fill
    // the panel instead of rendering at the fixed 350x600 popup size.
    await chrome.sidePanel.setOptions({ path: `${popupPath}?view=sidepanel` });

    if (mode === "sidepanel") {
      await chrome.action.setPopup({ popup: "" });
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } else {
      await chrome.sidePanel.setPanelBehavior({
        openPanelOnActionClick: false,
      });
      await chrome.action.setPopup({ popup: popupPath });
    }
  } catch (error) {
    console.error("Calendario: failed to apply open mode", error);
  }
};
