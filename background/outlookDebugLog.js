/* exported OUTLOOK_NO_TOKEN_LOGGED_KEY, OUTLOOK_WAS_CONNECTED_KEY,
   OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY, logOutlookDebug, tokenTail */

// Temporary diagnostics for the recurring hourly Outlook logout: a capped
// ring buffer in chrome.storage.local that survives service-worker restarts
// and popup closes, so we can see *why* a session died after the fact.
// Dump it from any extension console with:
//   chrome.storage.local.get("outlook_debug_log", (r) => console.table(r.outlook_debug_log))
const OUTLOOK_DEBUG_LOG_KEY = "outlook_debug_log";
// Guards the no-access-token log entry below so it's written once per
// transition into that state instead of every 1-minute badge-poll tick —
// otherwise an hour of identical no-op entries pushes the one interesting
// entry (why the tokens actually got cleared) out of the 100-entry ring
// buffer before anyone reads it. Persisted in storage, not a module-level
// flag, since the service worker gets torn down and respawned constantly.
const OUTLOOK_NO_TOKEN_LOGGED_KEY = "outlook_no_token_state_logged";
// Set true whenever a real token set is stored, left alone by every wipe
// path — so "no token in storage" can be told apart from "never signed in
// yet" / "user explicitly disconnected" (clearStoredAuth in outlookAuth.js
// removes this alongside the tokens on a real user-initiated sign-out).
// Only when this is true is a dead session worth automatically retrying —
// launching a real interactive Microsoft login window for someone who
// hasn't connected Outlook at all would be unwanted, not helpful.
const OUTLOOK_WAS_CONNECTED_KEY = "outlook_was_connected";
// Tracked once per signed-out episode so a still-dead session doesn't
// relaunch a real (credential-requiring) Microsoft login page every single
// time the popup asks for a token — one automatic try, then it waits for
// the user to click "Sign in with Outlook" themselves.
const OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY = "outlook_auto_recovery_attempted";

const logOutlookDebug = (event, detail = {}) =>
  new Promise((resolve) => {
    chrome.storage.local.get([OUTLOOK_DEBUG_LOG_KEY], (result) => {
      const log = Array.isArray(result[OUTLOOK_DEBUG_LOG_KEY])
        ? result[OUTLOOK_DEBUG_LOG_KEY]
        : [];
      log.push({
        at: new Date().toISOString(),
        src: "background",
        event,
        ...detail,
      });
      chrome.storage.local.set(
        { [OUTLOOK_DEBUG_LOG_KEY]: log.slice(-100) },
        () => resolve(),
      );
    });
  });

// Last 6 chars only — enough to tell two rotations apart in the log without
// writing whole tokens into it.
const tokenTail = (token) => (token ? `…${token.slice(-6)}` : null);
