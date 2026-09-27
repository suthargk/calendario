import store from "../reducers";
import { DEFAULT_ACCOUNT_ID, selectAccount } from "../selectors/accounts";

export { isUnauthorizedError } from "./accountAuth";

// Mirrors the storage key background.js reads for its own badge-fetch
// requests, which have no Redux store of their own to read the signed-in
// user's id from — see fetchAccountProfile in accountProfiles.js. Each
// account's copy lives under its own scopedKey().
export const ZOOM_USER_ID_KEY = "zoom_user_id";

export const ZOOM_API_BASE = "https://api.zoom.us/v2";
// Zoom's own brand blue — used as the "calendar" color for meetings shown
// alongside Google/Outlook events, since Zoom (unlike those two) has no
// concept of a calendar list to pick a color from.
export const ZOOM_BRAND_COLOR = "#2D8CFF";

// No `error.response` at all (network drop, timeout) or a 429/5xx is very
// plausibly transient rather than a real problem with this specific
// meeting — most likely to happen right at extension startup, when Google,
// Outlook, and Zoom's own List Meetings + several Get Meeting calls are all
// competing for the network at once. Worth a couple of retries rather than
// only ever recovering whenever the user happens to trigger the next fetch
// (e.g. a manual resync).
export const isTransientError = (error) =>
  !error.response || error.response.status === 429 || error.response.status >= 500;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The meetings this app ever lists (`/users/{userId}/meetings` for the
// signed-in user) are always ones that user hosts — Zoom's meeting object
// only carries an opaque `host_id`, not a display name/email, so the
// signed-in user's own profile (already in Redux) is what actually fills
// this in rather than leaving it null.
export const getZoomOrganizer = (accountId = DEFAULT_ACCOUNT_ID) => {
  const profile = selectAccount(store.getState(), "zoom", accountId)?.profile;
  return { displayName: profile?.name || null, email: profile?.email || null, self: true };
};

// Reads the signed-in Zoom user's own id out of Redux (populated by
// fetchAccountProfile in accountProfiles.js) rather than the `me` convenience
// value the List Meetings path also accepts — falls back to `me` only for
// the brief window between a fresh sign-in and that profile fetch actually
// landing.
export const getZoomUserId = (accountId = DEFAULT_ACCOUNT_ID) =>
  selectAccount(store.getState(), "zoom", accountId)?.profile?.id || "me";
