/* exported getValidOutlookAccessToken */

const setAccountFlag = (baseKey, accountId, value) =>
  setStorageValues({ [scopedKey(baseKey, accountId)]: value });

// Single source of truth for "is this Outlook account's stored token still
// good, and if not, refresh it." The popup asks for tokens via a message
// (see the CALENDARIO_ACCOUNT_GET_TOKEN listener in background.js) instead
// of talking to Microsoft's token endpoint itself, so this is the only place
// refreshes happen.
// Returns { accessToken, signedOut }. `signedOut` is only ever true when
// Microsoft explicitly rejected the refresh token (or there was none to
// begin with) — callers (the popup, in particular) must use it to decide
// whether to clear the user's session, rather than treating any null
// accessToken as "sign the user out." A transient failure (network error,
// 429, 5xx) also yields a null accessToken but signedOut: false, since the
// refresh token in storage is still perfectly good and the next attempt
// (alarm tick, popup reopen, manual retry) should just try again.
const getValidOutlookAccessToken = async ({
  accountId = DEFAULT_ACCOUNT_ID,
  forceRefresh = false,
  allowInteractiveFallback = false,
} = {}) => {
  const accessToken = await getStorageValue(scopedKey(OUTLOOK_ACCESS_TOKEN_KEY, accountId), null);
  if (!accessToken) {
    // Distinguish "signed out" from "session intact but access token
    // missing" — the latter would mean something cleared the access token
    // while leaving the refresh token behind, which shouldn't happen.
    const orphanedRt = await getStorageValue(scopedKey(OUTLOOK_REFRESH_TOKEN_KEY, accountId), null);
    const alreadyLogged = await getStorageValue(
      scopedKey(OUTLOOK_NO_TOKEN_LOGGED_KEY, accountId),
      false,
    );
    if (!alreadyLogged) {
      await logOutlookDebug("get-token-no-access-token", {
        accountId,
        hasRefreshToken: !!orphanedRt,
        forceRefresh,
      });
      await setAccountFlag(OUTLOOK_NO_TOKEN_LOGGED_KEY, accountId, true);
    }

    // The badge alarm's own silent-only calls (no popup watching) are almost
    // always what actually discovers a dead session and wipes it, well
    // before the user ever opens the popup — so by the time a popup-driven,
    // fallback-allowed call gets here, the token is already gone and this
    // branch, not the mid-refresh one below, is what needs to attempt
    // recovery. Only for a session that was genuinely connected before, and
    // only once per episode (see OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY).
    if (allowInteractiveFallback) {
      const wasConnected = await getStorageValue(
        scopedKey(OUTLOOK_WAS_CONNECTED_KEY, accountId),
        false,
      );
      const alreadyAttempted = await getStorageValue(
        scopedKey(OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY, accountId),
        false,
      );
      if (wasConnected && !alreadyAttempted) {
        await setAccountFlag(OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY, accountId, true);
        const recoveredToken = await attemptInteractiveOutlookRecovery(accountId);
        if (recoveredToken) {
          return { accessToken: recoveredToken, signedOut: false };
        }
      }
    }

    return { accessToken: null, signedOut: true };
  }

  const expiresAt = await getStorageValue(scopedKey(OUTLOOK_TOKEN_EXPIRES_AT_KEY, accountId), null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;

  if (!forceRefresh && !isExpired) return { accessToken, signedOut: false };

  try {
    const freshToken = await refreshOutlookTokenDeduped(accountId);
    return { accessToken: freshToken, signedOut: false };
  } catch (error) {
    if (error instanceof OutlookRefreshTokenInvalidError) {
      // Microsoft explicitly rejected the refresh token. Before giving up
      // on the session, try to mint a whole new token set silently off the
      // browser's Microsoft login cookie (prompt=none, no UI). This is the
      // documented recovery when refresh tokens hit a fixed lifetime or a
      // Conditional Access sign-in-frequency policy — the login session
      // usually outlives the refresh token.
      const silent = await silentOutlookReauth(accountId);
      if (silent.accessToken) {
        return { accessToken: silent.accessToken, signedOut: false };
      }
      if (!silent.definitive) {
        // The silent attempt failed for a non-definitive reason (network
        // dropped mid-attempt, endpoint unreachable) — don't destroy the
        // session over connectivity; retry on the next tick.
        return { accessToken: null, signedOut: false };
      }

      // Microsoft definitively refused the silent re-auth — the session
      // really is over as far as a no-UI refresh goes. Clear the tokens
      // first (a stale refresh token in storage is never useful again),
      // then — only when a human is actually waiting on this call — try
      // one real interactive window before giving up entirely.
      await logOutlookDebug("tokens-wiped-invalid-grant", {
        accountId,
        forceRefresh,
        description: error.message,
      });
      await setOutlookTokens(accountId, null, null, 0);

      if (allowInteractiveFallback) {
        await setAccountFlag(OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY, accountId, true);
        const recoveredToken = await attemptInteractiveOutlookRecovery(accountId);
        if (recoveredToken) {
          return { accessToken: recoveredToken, signedOut: false };
        }
      }

      return { accessToken: null, signedOut: true };
    }
    // Transient failures (network, 429, 5xx): leave the existing tokens in
    // storage untouched and let the next alarm tick or manual retry try again.
    return { accessToken: null, signedOut: false };
  }
};
