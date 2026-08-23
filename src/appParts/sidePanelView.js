// Set by the background worker on the side panel's path (see applyOpenMode in
// background.js). The popup keeps its fixed 350x600 size; the side panel is
// user-resizable, so there the app fills the viewport instead.
export const isSidePanelView =
  new URLSearchParams(window.location.search).get("view") === "sidepanel";
