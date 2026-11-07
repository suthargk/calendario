import { logOutlookDebug } from "./outlookDebugLog";

const ACCESS_TOKEN_KEY = "outlook_access_token";
const REFRESH_TOKEN_KEY = "outlook_refresh_token";
const EXPIRES_AT_KEY = "outlook_token_expires_at";
// Mirrors the same key in background.js — cleared only on a genuine
// user-initiated sign-out, so the background worker knows not to keep
// auto-launching an interactive recovery window for a session the user
// deliberately disconnected.
const WAS_CONNECTED_KEY = "outlook_was_connected";
// Mirrors OUTLOOK_TASKS_GRANTED_KEY in background/constants.js.
const TASKS_GRANTED_KEY = "outlook_tasks_granted";

export const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

const removeStoredValue = async (key) => {
  localStorage.removeItem(key);

  if (chrome.storage && chrome.storage.local) {
    try {
      await new Promise((resolve, reject) => {
        chrome.storage.local.remove([key], () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        });
      });
    } catch (error) {
      console.warn("Failed to remove from chrome.storage:", error);
    }
  }
};

export const clearStoredAuth = async (reason = "unspecified") => {
  await logOutlookDebug("popup-cleared-tokens", { reason });
  await removeStoredValue(ACCESS_TOKEN_KEY);
  await removeStoredValue(REFRESH_TOKEN_KEY);
  await removeStoredValue(EXPIRES_AT_KEY);
  if (reason === "user-signed-out") {
    await removeStoredValue(WAS_CONNECTED_KEY);
    await removeStoredValue(TASKS_GRANTED_KEY);
  }
};
