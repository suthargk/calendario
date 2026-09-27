/* exported refreshOutlookTokenDeduped, setOutlookTokens, OutlookRefreshTokenInvalidError */

// --- Outlook (Microsoft Graph) mirror of the Google token helpers. Written
// by hand for the same reason as the rest of this worker: no bundler/import
// step, and chrome.identity.getAuthToken has no Outlook equivalent, so
// refreshing goes straight to the Microsoft identity platform's token
// endpoint instead. Every function takes the account it's for; each
// account's tokens live under its own scopedKey()s (see accounts.js).

const getOutlookClientId = () =>
  chrome.runtime.getManifest().outlook?.client_id;

const setOutlookTokens = (accountId, accessToken, refreshToken, expiresInSeconds) =>
  setStorageValues({
    [scopedKey(OUTLOOK_ACCESS_TOKEN_KEY, accountId)]: accessToken,
    [scopedKey(OUTLOOK_REFRESH_TOKEN_KEY, accountId)]: refreshToken,
    [scopedKey(OUTLOOK_TOKEN_EXPIRES_AT_KEY, accountId)]: accessToken
      ? Date.now() + expiresInSeconds * 1000
      : null,
    // A real token means we've left the no-token state — let the next
    // time it's hit log again instead of staying silenced forever, and
    // clear the recovery guards so a *future* death gets its own fresh
    // automatic-retry attempt rather than being silenced by this one.
    ...(accessToken
      ? {
          [scopedKey(OUTLOOK_NO_TOKEN_LOGGED_KEY, accountId)]: false,
          [scopedKey(OUTLOOK_WAS_CONNECTED_KEY, accountId)]: true,
          [scopedKey(OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY, accountId)]: false,
        }
      : {}),
  });

// Thrown only when Microsoft has explicitly told us the refresh token is
// dead (invalid_grant: revoked, expired, or superseded by a rotation we
// lost). Every other failure — network error, timeout, 429, 5xx — is
// transient and must NOT be treated the same way, or a momentary blip at
// the ~1hr refresh boundary wipes a perfectly good refresh token and forces
// an interactive re-login every hour.
class OutlookRefreshTokenInvalidError extends Error {}

const refreshOutlookToken = async (accountId) => {
  const refreshTokenKey = scopedKey(OUTLOOK_REFRESH_TOKEN_KEY, accountId);
  const refreshToken = await getStorageValue(refreshTokenKey, null);
  const clientId = getOutlookClientId();

  if (!refreshToken || !clientId) {
    await logOutlookDebug("refresh-skipped", {
      accountId,
      hasRefreshToken: !!refreshToken,
      hasClientId: !!clientId,
    });
    return null;
  }

  await logOutlookDebug("refresh-attempt", { accountId, rt: tokenTail(refreshToken) });

  let response;
  try {
    response = await fetch(OUTLOOK_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        scope: OUTLOOK_SCOPES,
      }).toString(),
    });
  } catch (error) {
    // Network error reaching Microsoft — transient, leave stored tokens alone.
    await logOutlookDebug("refresh-network-error", { accountId, message: error?.message });
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    if (errorBody?.error === "invalid_grant") {
      // Microsoft rotates the refresh token on every use, and MV3 tears
      // down and respawns this service worker constantly (~30s idle
      // timeout), so `outlookRefreshPromises` only dedupes calls that land
      // in the same worker instance. Two refreshes triggered moments apart
      // (e.g. the badge alarm and a popup open, right at the ~1hr expiry
      // boundary) routinely run in separate instances, both read the same
      // still-valid refresh token, and race Microsoft: the first rotates it
      // successfully, the second gets invalid_grant for the now-consumed
      // token. If the token in storage has already changed since we read
      // it, that's what happened here — we just lost the race, the session
      // is fine, don't wipe the token the winner just saved.
      const currentRefreshToken = await getStorageValue(refreshTokenKey, null);
      if (currentRefreshToken !== refreshToken) {
        await logOutlookDebug("refresh-invalid-grant-lost-race", {
          accountId,
          rt: tokenTail(refreshToken),
          currentRt: tokenTail(currentRefreshToken),
        });
        return null;
      }
      await logOutlookDebug("refresh-invalid-grant-fatal", {
        accountId,
        rt: tokenTail(refreshToken),
        description: errorBody.error_description,
      });
      throw new OutlookRefreshTokenInvalidError(
        errorBody.error_description || "invalid_grant",
      );
    }
    // Anything else (429, 5xx, malformed response, ...) is transient.
    await logOutlookDebug("refresh-http-error", {
      accountId,
      status: response.status,
      error: errorBody?.error,
      description: errorBody?.error_description,
    });
    return null;
  }

  const body = await response.json();
  await setOutlookTokens(
    accountId,
    body.access_token,
    body.refresh_token || refreshToken,
    body.expires_in,
  );
  await logOutlookDebug("refresh-success", {
    accountId,
    oldRt: tokenTail(refreshToken),
    newRt: tokenTail(body.refresh_token || refreshToken),
    rotated: !!body.refresh_token && body.refresh_token !== refreshToken,
    expiresIn: body.expires_in,
  });
  return body.access_token;
};

// Microsoft rotates the refresh token on every use. Both the popup and this
// worker's own alarm-driven badge refresh need a valid Outlook token, and if
// they each called refreshOutlookToken() independently, one of them could
// end up using a refresh token the other had *just* rotated away — rejected
// by Microsoft as invalid_grant, wiping the whole session. Funnelling every
// refresh of an account through one in-flight promise means concurrent
// callers share one request instead of racing.
const outlookRefreshPromises = new Map();

const refreshOutlookTokenDeduped = (accountId = DEFAULT_ACCOUNT_ID) => {
  if (!outlookRefreshPromises.has(accountId)) {
    outlookRefreshPromises.set(
      accountId,
      refreshOutlookToken(accountId).finally(() => {
        outlookRefreshPromises.delete(accountId);
      }),
    );
  }
  return outlookRefreshPromises.get(accountId);
};
