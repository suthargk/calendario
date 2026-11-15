// Right-clicking an event opens its "More" menu at the pointer. The menu
// belongs to the event's open card (EventCardDetail), which may not exist yet
// — the click opens the card too — so the request waits here for the card to
// pick it up when it mounts, or reaches an already-open card as a window
// event.

export const EVENT_MENU_REQUEST = "calendario:event-menu-request";

// How long a request may wait for its card to mount.
const REQUEST_TTL_MS = 1500;

let pending = null;

const keyOf = (event) => `${event.provider || "google"}:${event.id}`;

export const requestEventMenu = (event, { x, y }) => {
  pending = { key: keyOf(event), x, y, at: Date.now() };
  window.dispatchEvent(new CustomEvent(EVENT_MENU_REQUEST, { detail: pending }));
};

// The pending request for `event`, if any (and fresh), taken so that only one
// card answers it.
export const takeEventMenuRequest = (event) => {
  if (!pending || pending.key !== keyOf(event) || Date.now() - pending.at > REQUEST_TTL_MS) return null;
  const request = pending;
  pending = null;
  return request;
};

// Links and text fields keep the browser's own menu.
const KEEP_NATIVE = "a[href], input, textarea, select, [contenteditable='true']";

// A `contextmenu` handler that passes the pointer to `onMenu({ x, y })`.
// Right-clicks inside the element's portals (an open menu, the details page)
// reach here through React but aren't on it, so they're left alone.
export const pointMenuHandler = (onMenu) => (e) => {
  if (!e.currentTarget.contains(e.target) || e.target.closest?.(KEEP_NATIVE)) return;
  e.preventDefault();
  e.stopPropagation();
  onMenu({ x: e.clientX, y: e.clientY });
};

// Opens `event`'s menu at the pointer, in its card — after `open()` has
// opened the card, if it wasn't already.
export const eventMenuHandler = (event, open) =>
  pointMenuHandler((point) => {
    requestEventMenu(event, point);
    open?.();
  });
