/* exported getValidZoomAccessToken, performZoomSignIn */

// --- Zoom OAuth. Zoom (like Microsoft) has no chrome.identity.getAuthToken
// equivalent, so this follows the same Authorization Code + PKCE pattern as
// the Outlook files, via chrome.identity.launchWebAuthFlow. Zoom's token
// endpoint has no documented silent/prompt=none re-auth the way Microsoft's
// does, so — unlike Outlook — there's no silent-reauth or auto-interactive-
// recovery path here: a dead refresh token just signs the user out and
// waits for them to reconnect from Settings.

const getZoomClientId = () => chrome.runtime.getManifest().zoom?.client_id;

const setZoomTokens = (accessToken, refreshToken, expiresInSeconds) =>
  new Promise((resolve) => {
    chrome.storage.local.set(
      {
        [ZOOM_ACCESS_TOKEN_KEY]: accessToken,
        [ZOOM_REFRESH_TOKEN_KEY]: refreshToken,
        [ZOOM_TOKEN_EXPIRES_AT_KEY]: accessToken
          ? Date.now() + expiresInSeconds * 1000
          : null,
      },
      () => resolve(),
    );
  });

class ZoomRefreshTokenInvalidError extends Error {}

const refreshZoomToken = async () => {
  const refreshToken = await getStorageValue(ZOOM_REFRESH_TOKEN_KEY, null);
  const clientId = getZoomClientId();

  if (!refreshToken || !clientId) return null;

  let response;
  try {
    response = await fetch(ZOOM_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).toString(),
    });
  } catch {
    // Network error reaching Zoom — transient, leave stored tokens alone.
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    if (errorBody?.error === "invalid_grant") {
      throw new ZoomRefreshTokenInvalidError(
        errorBody.reason || "invalid_grant",
      );
    }
    // Anything else (429, 5xx, malformed response, ...) is transient.
    return null;
  }

  const body = await response.json();
  await setZoomTokens(
    body.access_token,
    body.refresh_token || refreshToken,
    body.expires_in,
  );
  return body.access_token;
};

// Same single-flight reasoning as outlookRefreshPromise: the badge alarm
// and a popup request can both hit an expired token at once.
let zoomRefreshPromise = null;

const refreshZoomTokenDeduped = () => {
  if (!zoomRefreshPromise) {
    zoomRefreshPromise = refreshZoomToken().finally(() => {
      zoomRefreshPromise = null;
    });
  }
  return zoomRefreshPromise;
};

// Returns { accessToken, signedOut }, same contract as
// getValidOutlookAccessToken — signedOut is only true when Zoom explicitly
// rejected the refresh token (or there was none to begin with).
const getValidZoomAccessToken = async ({ forceRefresh = false } = {}) => {
  const accessToken = await getStorageValue(ZOOM_ACCESS_TOKEN_KEY, null);
  if (!accessToken) return { accessToken: null, signedOut: true };

  const expiresAt = await getStorageValue(ZOOM_TOKEN_EXPIRES_AT_KEY, null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;

  if (!forceRefresh && !isExpired) return { accessToken, signedOut: false };

  try {
    const freshToken = await refreshZoomTokenDeduped();
    return { accessToken: freshToken, signedOut: false };
  } catch (error) {
    if (error instanceof ZoomRefreshTokenInvalidError) {
      await setZoomTokens(null, null, 0);
      return { accessToken: null, signedOut: true };
    }
    // Transient failure: leave the existing tokens in storage untouched.
    return { accessToken: null, signedOut: false };
  }
};

// Interactive sign-in has to run here rather than the popup for the same
// reason as performOutlookSignIn: launchWebAuthFlow's window steals focus
// and would tear down the popup (and this promise) mid-flight.
const runZoomAuthCodeFlow = async () => {
  const clientId = getZoomClientId();
  if (!clientId || clientId === "YOUR_ZOOM_CLIENT_ID") {
    throw new Error(
      "Zoom Client ID not configured. Please add it to manifest.json's zoom.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: `${ZOOM_AUTHORIZE_ENDPOINT}?${authParams.toString()}`,
        interactive: true,
      },
      (redirectURL) => {
        if (chrome.runtime.lastError || !redirectURL) {
          reject(
            new Error(
              chrome.runtime.lastError?.message ||
                "Authentication cancelled or failed",
            ),
          );
          return;
        }
        resolve(redirectURL);
      },
    );
  });

  const url = new URL(redirectURL);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    throw new Error(
      `OAuth error: ${error} - ${url.searchParams.get("error_description") || ""}`,
    );
  }
  if (!code) {
    throw new Error("Authorization code not found in redirect URL");
  }

  const tokenResponse = await fetch(ZOOM_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectURI,
      code_verifier: codeVerifier,
    }).toString(),
  }).then((res) => res.json());

  if (tokenResponse.error) {
    throw new Error(tokenResponse.reason || tokenResponse.error);
  }

  await setZoomTokens(
    tokenResponse.access_token,
    tokenResponse.refresh_token,
    tokenResponse.expires_in,
  );
  return tokenResponse.access_token;
};

const performZoomSignIn = () => runZoomAuthCodeFlow();
