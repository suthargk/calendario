// The popup keeps its theme choice in localStorage ("light" | "dark", absent
// meaning follow the system). Content scripts have no access to that
// localStorage, so the choice is mirrored into chrome.storage.local for the
// reminder cards to follow — see content-script/reminderCards.js.
export const THEME_PREFERENCE_KEY = "theme_preference"; // "system" | "light" | "dark"

export const mirrorThemePreference = () => {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return;
  const stored = localStorage.getItem("theme");
  chrome.storage.local.set({
    [THEME_PREFERENCE_KEY]: stored === "dark" || stored === "light" ? stored : "system",
  });
};
