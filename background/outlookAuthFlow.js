/* exported runOutlookAuthCodeFlow, storeOutlookSession, signInOutlookAccount */

// --- Outlook sign-in. Interactive sign-in *must* run here rather than in the
// popup: chrome.identity.launchWebAuthFlow opens a new top-level window for
// the Microsoft sign-in page, which steals focus and causes the extension's
// action popup to close immediately (standard popup behaviour). If the flow
// ran in the popup's own JS context, that context — and the pending
// promise waiting on the auth window — would be torn down mid-flight,
// silently dropping the whole sign-in attempt. The service worker has no
// such lifecycle tie to the popup, so it can safely see the flow through
// and persist the tokens; the popup picks up the signed-in state next time
// it's opened (checkAuthStatus() runs on every mount).

// Decodes a JWT's payload without verifying the signature — fine here since
// this only reads back a token Microsoft just handed us over HTTPS, never an
// externally-supplied one.
const decodeJwtPayload = (jwt) => {
  try {
    const payload = jwt.split(".")[1];
    const json = decodeURIComponent(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
        .split("")
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join(""),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
};

// Runs the full Authorization Code + PKCE flow. With
// `{ interactive: true, prompt: "select_account" }` this is the normal
// user-visible sign-in. With `{ interactive: false, prompt: "none" }` it
// runs invisibly: Microsoft's login session cookie in the browser is used
// to mint a fresh authorization code with no UI at all, which is
// Microsoft's own prescribed remedy when a refresh token hits a fixed
// lifetime or a Conditional Access sign-in-frequency policy. If the silent
// variant does need user interaction (session gone, consent required),
// launchWebAuthFlow rejects instead of flashing a window.
//
// Doesn't store anything — resolves the token response plus the account's
// login hint, and the caller decides which account slot it belongs to
// (storeOutlookSession).
//
// `scope` defaults to the calendar scopes; connecting tasks passes them plus
// Tasks.ReadWrite (see background/tasksAccess.js).
const runOutlookAuthCodeFlow = async ({ interactive, prompt, loginHint, scope = OUTLOOK_SCOPES }) => {
  const clientId = getOutlookClientId();
  if (!clientId || clientId === "YOUR_AZURE_CLIENT_ID") {
    throw new Error(
      "Outlook Client ID not configured. Please add it to manifest.json's outlook.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    response_mode: "query",
    scope,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt,
    ...(loginHint ? { login_hint: loginHint } : {}),
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: `${OUTLOOK_AUTHORIZE_ENDPOINT}?${authParams.toString()}`,
        interactive,
        // For the silent (prompt=none) flow: Microsoft's page may load and
        // run a few JS redirects before landing on the redirect URI. By
        // default Chrome aborts a non-interactive flow as soon as a page
        // renders ("User interaction required...") — give it a grace
        // window to finish redirecting instead. Both options are ignored
        // when interactive is true.
        abortOnLoadForNonInteractive: false,
        timeoutMsForNonInteractive: 30000,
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
    // `oauthError` marks failures where Microsoft itself answered (e.g.
    // login_required, consent_required) — a definitive "no", as opposed to
    // a network problem where retrying later could still succeed.
    const errorDescription = url.searchParams.get("error_description") || "";
    const err = new Error(`OAuth error: ${error} - ${errorDescription}`);
    err.oauthError = error;
    err.oauthErrorDescription = errorDescription;
    throw err;
  }
  if (!code) {
    throw new Error("Authorization code not found in redirect URL");
  }

  const tokenResponse = await fetch(OUTLOOK_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectURI,
      code_verifier: codeVerifier,
      scope,
    }).toString(),
  }).then((res) => res.json());

  if (tokenResponse.error) {
    const err = new Error(
      tokenResponse.error_description || tokenResponse.error,
    );
    err.oauthError = tokenResponse.error;
    err.oauthErrorDescription = tokenResponse.error_description || "";
    throw err;
  }

  const idTokenClaims = tokenResponse.id_token
    ? decodeJwtPayload(tokenResponse.id_token)
    : null;
  const freshLoginHint =
    idTokenClaims?.preferred_username ||
    idTokenClaims?.email ||
    idTokenClaims?.upn ||
    null;

  await logOutlookDebug("auth-code-flow-success", {
    interactive,
    rt: tokenTail(tokenResponse.refresh_token),
    hasRefreshToken: !!tokenResponse.refresh_token,
    expiresIn: tokenResponse.expires_in,
    grantedScope: tokenResponse.scope,
    usedLoginHint: !!loginHint,
  });
  return { tokenResponse, loginHint: freshLoginHint || loginHint || null };
};

// Persists a finished flow's tokens under one account's keys. The login
// hint is cached from the ID token's `preferred_username` so later silent
// (prompt=none) requests can tell Microsoft which of the browser's signed-in
// accounts to use — see OUTLOOK_LOGIN_HINT_KEY in constants.js.
const storeOutlookSession = async (accountId, { tokenResponse, loginHint }) => {
  await setOutlookTokens(
    accountId,
    tokenResponse.access_token,
    tokenResponse.refresh_token,
    tokenResponse.expires_in,
  );
  if (loginHint) {
    await setStorageValues({ [scopedKey(OUTLOOK_LOGIN_HINT_KEY, accountId)]: loginHint });
  }
};

// Re-runs the flow for an account that's already connected (silent re-auth
// and interactive recovery), pre-selecting it with its stored login hint.
// Asks for the same scopes the account's refreshes use, so a re-auth keeps
// tasks access — unless that consent is what's missing now, in which case
// it's dropped and the calendar scopes alone are tried (losing tasks must
// never cost the calendar its session).
const signInOutlookAccount = async (accountId, { interactive, prompt }) => {
  const loginHint = await getStorageValue(scopedKey(OUTLOOK_LOGIN_HINT_KEY, accountId), null);
  const scope = await getOutlookScopes(accountId);
  let result;
  try {
    result = await runOutlookAuthCodeFlow({ interactive, prompt, loginHint, scope });
  } catch (error) {
    const isConsentError = isOutlookConsentError({
      error: error?.oauthError,
      error_description: error?.oauthErrorDescription,
    });
    if (scope === OUTLOOK_SCOPES || !isConsentError) throw error;
    await dropOutlookTasksGrant(accountId, "reauth-consent-missing");
    result = await runOutlookAuthCodeFlow({ interactive, prompt, loginHint });
  }
  await storeOutlookSession(accountId, result);
  return result.tokenResponse.access_token;
};
