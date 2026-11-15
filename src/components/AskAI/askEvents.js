// Opening Ask from anywhere in the popup: the search bar's Ask button, ⌘J,
// an event's More menu (`pinned`), the timeline's selection bar
// (`selection`), or text to send straight away (`text`, from the right-click
// menu or the address bar). AskHost listens.
export const OPEN_ASK = "calendario:open-ask";

export const openAsk = ({ pinned = null, selection = [], text = "" } = {}) =>
  window.dispatchEvent(new CustomEvent(OPEN_ASK, { detail: { pinned, selection, text } }));

// The header's Sync button runs its sync when Ask says "sync now".
export const SYNC_NOW = "calendario:sync-now";
