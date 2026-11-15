// Keyboard shortcuts read "⌘K" on a Mac and "Ctrl+K" everywhere else (the
// handlers take either modifier).
export const IS_MAC = /mac|iphone|ipad/i.test(
  (typeof navigator !== "undefined" && (navigator.userAgentData?.platform || navigator.platform)) || "",
);

export const shortcutLabel = (key) => (IS_MAC ? `⌘${key}` : `Ctrl+${key}`);
