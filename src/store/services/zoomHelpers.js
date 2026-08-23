import { SET_ZOOM_USER_AUTH } from "../actions";
import store from "../reducers";
import { clearStoredAuth, refreshAccessToken } from "./zoomAuth";

// Mirrors the storage key background.js reads for its own badge-fetch
// requests, which have no Redux store of their own to read the signed-in
// user's id from — see the comment above fetchZoomUserProfile in
// zoomProfile.js.
export const ZOOM_USER_ID_KEY = "zoom_user_id";

export const ZOOM_API_BASE = "https://api.zoom.us/v2";
// Zoom's own brand blue — used as the "calendar" color for meetings shown
// alongside Google/Outlook events, since Zoom (unlike those two) has no
// concept of a calendar list to pick a color from.
export const ZOOM_BRAND_COLOR = "#2D8CFF";

export const isUnauthorizedError = (error) =>
  error.response && error.response.status === 401;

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

export const signOutAfterAuthFailure = async () => {
  await clearStoredAuth();
  store.dispatch({
    type: SET_ZOOM_USER_AUTH,
    payload: { isSignedIn: false, access_token: null },
  });
};

export const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_ZOOM_USER_AUTH,
    payload: { isSignedIn: true, access_token: accessToken },
  });

  return request();
};

// The meetings this app ever lists (`/users/{userId}/meetings` for the
// signed-in user) are always ones that user hosts — Zoom's meeting object
// only carries an opaque `host_id`, not a display name/email, so the
// signed-in user's own profile (already in Redux) is what actually fills
// this in rather than leaving it null.
export const getZoomOrganizer = () => {
  const profile = store.getState().zoomUser.profile;
  return { displayName: profile?.name || null, email: profile?.email || null, self: true };
};

// Reads the signed-in Zoom user's own id out of Redux (populated by
// fetchZoomUserProfile in zoomProfile.js) rather than the `me` convenience
// value the List Meetings path also accepts — falls back to `me` only for
// the brief window between a fresh sign-in and that profile fetch actually
// landing.
export const getZoomUserId = () => store.getState().zoomUser.profile?.id || "me";
