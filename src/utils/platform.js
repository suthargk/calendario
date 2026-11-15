// Keyboard shortcuts read "⌘K" on a Mac and "Ctrl+K" everywhere else (the
// handlers take either modifier).
export const IS_MAC = /mac|iphone|ipad/i.test(
  (typeof navigator !== "undefined" && (navigator.userAgentData?.platform || navigator.platform)) || "",
);

export const shortcutLabel = (key) => (IS_MAC ? `⌘${key}` : `Ctrl+${key}`);

// Microsoft Edge (Chromium): its own add-ons store, and no Chrome sign-in.
export const isEdge = () =>
  typeof navigator !== "undefined" &&
  ((navigator.userAgentData?.brands || []).some((entry) => /Edge/i.test(entry.brand)) ||
    /\bEdg\//.test(navigator.userAgent || ""));
