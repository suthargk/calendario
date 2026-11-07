/* exported performAccountSignIn, performAccountSignOut, getValidAccountToken */

// Interactive sign-in, sign-out and token hand-out for every account the
// popup asks about (see the CALENDARIO_ACCOUNT_* listeners in
// background.js). Interactive sign-in has to run here, not in the popup:
// launchWebAuthFlow opens a window that steals focus and closes the popup,
// which would tear down a promise waiting on it there.

const PROFILE_FETCHERS = {
  google: async (token) => {
    const info = await fetchJson("https://www.googleapis.com/oauth2/v2/userinfo", token);
    return { id: info.id, email: info.email, name: info.name, picture: info.picture || null };
  },
  outlook: async (token) => {
    const info = await fetchJson("https://graph.microsoft.com/v1.0/me", token);
    return {
      id: info.id,
      email: info.mail || info.userPrincipalName,
      name: info.displayName,
      picture: null,
    };
  },
  zoom: async (token) => {
    const info = await fetchJson("https://api.zoom.us/v2/users/me", token);
    return {
      id: info.id,
      email: info.email,
      name: [info.first_name, info.last_name].filter(Boolean).join(" ") || info.display_name,
      picture: info.pic_url || null,
    };
  },
};

const fetchJson = async (url, token) => {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`Profile request failed with ${response.status}`);
  return response.json();
};

const DUPLICATE_MESSAGES = {
  google: "This Google account is already connected.",
  outlook: "This Outlook account is already connected.",
  // Zoom's sign-in page reuses whichever account zoom.us is signed in to,
  // with no account picker of its own.
  zoom: "This Zoom account is already connected. To add a different one, sign out of zoom.us in your browser first, then try again.",
};

class DuplicateAccountError extends Error {}

// Runs the provider's sign-in window and returns { accessToken, store },
// where store(accountId) persists the tokens under that account's keys —
// deferred until the account turned out not to be a duplicate.
const runProviderSignIn = async (provider, { isNewDefault, loginHint }) => {
  if (provider === "google") {
    const { accessToken, expiresIn } = await runGoogleWebAuthFlow({
      interactive: true,
      prompt: "select_account",
      loginHint,
    });
    return {
      accessToken,
      store: (id) => setGoogleAccountToken(id, accessToken, expiresIn),
    };
  }

  if (provider === "outlook") {
    // The first Outlook account signs in with prompt=consent: Microsoft
    // only grants offline_access (a durable refresh token) through the
    // consent dialog, and an earlier consent that predates that scope is
    // never upgraded silently. Further accounts get the account picker —
    // an account that hasn't consented yet still sees the consent dialog.
    const result = await runOutlookAuthCodeFlow({
      interactive: true,
      prompt: isNewDefault ? "consent" : "select_account",
      loginHint,
    });
    return {
      accessToken: result.tokenResponse.access_token,
      store: (id) => storeOutlookSession(id, result),
    };
  }

  const tokenResponse = await runZoomAuthCodeFlow();
  return {
    accessToken: tokenResponse.access_token,
    store: (id) =>
      setZoomTokens(id, tokenResponse.access_token, tokenResponse.refresh_token, tokenResponse.expires_in),
  };
};

// `accountId` names the slot to sign into: the default account's, an
// existing added account's (reconnecting it), or none for a brand-new added
// account. Resolves { accountId, accessToken, profile }.
const performAccountSignIn = async ({ provider, accountId, existingEmails = [], loginHint }) => {
  const targetId = accountId || generateAccountId(provider);
  const isNewDefault = targetId === DEFAULT_ACCOUNT_ID;

  const { accessToken, store } = await runProviderSignIn(provider, {
    isNewDefault,
    loginHint,
  });

  const profile = await PROFILE_FETCHERS[provider](accessToken);
  const email = (profile.email || "").toLowerCase();
  if (email && existingEmails.map((e) => e.toLowerCase()).includes(email)) {
    throw new DuplicateAccountError(DUPLICATE_MESSAGES[provider]);
  }

  await store(targetId);
  if (provider === "zoom" && profile.id) {
    await setStorageValues({ [scopedKey(ZOOM_USER_ID_KEY, targetId)]: profile.id });
  }
  if (!isNewDefault) {
    await addRegisteredAccount(provider, {
      id: targetId,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });
  }
  // Diagnostic probes for the default Outlook account's brand-new refresh
  // token — see runOutlookRefreshProbe in background.js.
  if (provider === "outlook" && isNewDefault) {
    chrome.alarms.create(OUTLOOK_PROBE_ALARM_2MIN, { delayInMinutes: 2 });
    chrome.alarms.create(OUTLOOK_PROBE_ALARM_30MIN, { delayInMinutes: 30 });
  }

  return { accountId: targetId, accessToken, profile };
};

// Each provider's per-account keys, cleared when an added account is
// disconnected (the default account is signed out by the popup itself).
const ACCOUNT_KEYS = {
  google: [
    ACCESS_TOKEN_KEY,
    GOOGLE_TOKEN_EXPIRES_AT_KEY,
    ENABLED_CALENDAR_IDS_KEY,
    GOOGLE_TASKS_TOKEN_KEY,
    GOOGLE_TASKS_EXPIRES_AT_KEY,
    GOOGLE_TASKS_GRANTED_KEY,
  ],
  outlook: [
    OUTLOOK_TASKS_GRANTED_KEY,
    OUTLOOK_ACCESS_TOKEN_KEY,
    OUTLOOK_REFRESH_TOKEN_KEY,
    OUTLOOK_TOKEN_EXPIRES_AT_KEY,
    OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
    OUTLOOK_LOGIN_HINT_KEY,
    OUTLOOK_NO_TOKEN_LOGGED_KEY,
    OUTLOOK_WAS_CONNECTED_KEY,
    OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY,
  ],
  zoom: [ZOOM_ACCESS_TOKEN_KEY, ZOOM_REFRESH_TOKEN_KEY, ZOOM_TOKEN_EXPIRES_AT_KEY, ZOOM_USER_ID_KEY],
};

const performAccountSignOut = async ({ provider, accountId }) => {
  if (!accountId || accountId === DEFAULT_ACCOUNT_ID) return;

  if (provider === "google") {
    const tokens = await Promise.all(
      [ACCESS_TOKEN_KEY, GOOGLE_TASKS_TOKEN_KEY].map((key) =>
        getStorageValue(scopedKey(key, accountId), null),
      ),
    );
    tokens.filter(Boolean).forEach((token) => {
      fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`).catch(() => {});
    });
  }
  await removeStorageValues(ACCOUNT_KEYS[provider].map((key) => scopedKey(key, accountId)));
  await removeRegisteredAccount(provider, accountId);
};

// { accessToken, signedOut } for one account; `interactiveFallback` lets a
// dead Outlook session try one real sign-in window, since a human is
// waiting on the popup.
const getValidAccountToken = ({ provider, accountId, forceRefresh, interactiveFallback }) => {
  if (provider === "google") return getValidGoogleAccessToken({ accountId, forceRefresh });
  if (provider === "outlook") {
    return getValidOutlookAccessToken({
      accountId,
      forceRefresh,
      allowInteractiveFallback: !!interactiveFallback,
    });
  }
  return getValidZoomAccessToken({ accountId, forceRefresh });
};
