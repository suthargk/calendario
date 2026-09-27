import { SET_ACCOUNT_PROFILE } from "../actions";
import store from "../reducers";
import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAccountToken, isDefaultAccount } from "./accountAuth";
import { removeStorageKeys, scopedKey, updateRegisteredAccount } from "./accountStorage";
import { getUserInfo as getGoogleUserInfo } from "./googleAuth";
import { getUserInfo as getOutlookUserInfo } from "./outlookAuth";
import { GRAPH_BASE } from "./outlookHelpers";
import { getStorageValue, setStorageValue } from "./storage";
import { getUserInfo as getZoomUserInfo } from "./zoomAuth";
import { ZOOM_USER_ID_KEY } from "./zoomHelpers";

const PROFILE_FETCHERS = {
  google: getGoogleUserInfo,
  outlook: getOutlookUserInfo,
  zoom: getZoomUserInfo,
};

// A profile is re-read from the provider at most this often; in between,
// every popup open shows the cached copy.
const PROFILE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

// `{ id, name, email, picture, pictureDataUrl, fetchedAt }` per account. The
// photo is kept as a data URL so the avatar draws instantly and offline,
// instead of waiting on the profile request and then the image download
// every time the popup opens.
const profileKey = (provider, accountId) => scopedKey(`${provider}_account_profile`, accountId);

// The photo's bytes as a data URL, or null if it can't be downloaded (the
// avatar then falls back to the URL itself, or to initials).
const toDataUrl = async (url, headers) => {
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

// Graph's /me has no photo URL: the photo is only served as bytes, behind the
// account's token (User.Read covers it), so it can't go in an <img> as is.
// The 96px size first; personal accounts may only have the original one, and
// a user without a photo gets a 404 from both.
const GRAPH_PHOTO_URLS = [`${GRAPH_BASE}/me/photos/96x96/$value`, `${GRAPH_BASE}/me/photo/$value`];

const fetchOutlookPhoto = async (token) => {
  for (const url of GRAPH_PHOTO_URLS) {
    const dataUrl = await toDataUrl(url, { Authorization: `Bearer ${token}` });
    if (dataUrl) return dataUrl;
  }
  return null;
};

// A provider whose profile has no photo URL, and how to load the photo itself.
const PHOTO_FETCHERS = {
  outlook: fetchOutlookPhoto,
};

// Loads the signed-in user's name/email/picture for one account from the
// provider into Redux, and caches it (see restoreAccountProfile).
// Outlook needs this before its events are normalized: Graph doesn't flag
// the user's own attendee entry server-side, so it's matched by this email.
export const fetchAccountProfile = async (provider, accountId = DEFAULT_ACCOUNT_ID, accessToken) => {
  const id = accountId || DEFAULT_ACCOUNT_ID;
  const token = accessToken || getAccountToken(provider, id);
  if (!token) return null;

  try {
    const info = await PROFILE_FETCHERS[provider](token);
    const cached = await getStorageValue(profileKey(provider, id), null);
    const picture = info.picture || null;
    const profile = {
      id: info.id || null,
      name: info.name || info.email || "",
      email: info.email || "",
      picture,
      // Downloaded again only when the photo itself changed (Outlook's, having
      // no URL to compare, on each refresh — at most daily).
      pictureDataUrl: PHOTO_FETCHERS[provider]
        ? await PHOTO_FETCHERS[provider](token)
        : picture && cached?.picture === picture && cached.pictureDataUrl
          ? cached.pictureDataUrl
          : picture
            ? await toDataUrl(picture)
            : null,
    };
    store.dispatch({ type: SET_ACCOUNT_PROFILE, payload: { provider, id, profile } });
    await setStorageValue(profileKey(provider, id), { ...profile, fetchedAt: Date.now() });

    // Added accounts keep a copy in the registry so Settings can show who
    // they are even while their token needs reconnecting.
    if (!isDefaultAccount(id)) {
      await updateRegisteredAccount(provider, id, {
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
      });
    }
    // The background worker lists meetings by the user's real Zoom id
    // rather than `me`, and has no Redux store to read it from.
    if (provider === "zoom" && profile.id) {
      await setStorageValue(scopedKey(ZOOM_USER_ID_KEY, id), profile.id);
    }
    return profile;
  } catch (error) {
    console.log(`Unable to fetch ${provider} user profile:`, error);
    return null;
  }
};

// On startup: the cached profile straight into Redux, re-read from the
// provider only when there's none yet (waited for — Outlook needs the email)
// or it's over a day old (quietly, in the background).
export const restoreAccountProfile = async (provider, accountId = DEFAULT_ACCOUNT_ID) => {
  const id = accountId || DEFAULT_ACCOUNT_ID;
  const cached = await getStorageValue(profileKey(provider, id), null);
  if (!cached?.email) return fetchAccountProfile(provider, id);

  const { fetchedAt, ...profile } = cached;
  store.dispatch({ type: SET_ACCOUNT_PROFILE, payload: { provider, id, profile } });
  if (!fetchedAt || Date.now() - fetchedAt > PROFILE_MAX_AGE_MS) {
    fetchAccountProfile(provider, id);
  }
  return profile;
};

export const clearCachedProfile = (provider, accountId = DEFAULT_ACCOUNT_ID) =>
  removeStorageKeys([profileKey(provider, accountId || DEFAULT_ACCOUNT_ID)]);
