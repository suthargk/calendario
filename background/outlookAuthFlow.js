/* exported performOutlookSignIn */

// --- Interactive Outlook sign-in. This *must* run here rather than in the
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
const runOutlookAuthCodeFlow = async ({ interactive, prompt }) => {
  const clientId = getOutlookClientId();
  if (!clientId || clientId === "YOUR_AZURE_CLIENT_ID") {
    throw new Error(
      "Outlook Client ID not configured. Please add it to manifest.json's outlook.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const loginHint = await getStorageValue(OUTLOOK_LOGIN_HINT_KEY, null);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    response_mode: "query",
    scope: OUTLOOK_SCOPES,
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
    const err = new Error(
      `OAuth error: ${error} - ${url.searchParams.get("error_description") || ""}`,
    );
    err.oauthError = error;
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
      scope: OUTLOOK_SCOPES,
    }).toString(),
  }).then((res) => res.json());

  if (tokenResponse.error) {
    const err = new Error(
      tokenResponse.error_description || tokenResponse.error,
    );
    err.oauthError = tokenResponse.error;
    throw err;
  }

  await setOutlookTokens(
    tokenResponse.access_token,
    tokenResponse.refresh_token,
    tokenResponse.expires_in,
  );

  const idTokenClaims = tokenResponse.id_token
    ? decodeJwtPayload(tokenResponse.id_token)
    : null;
  const freshLoginHint =
    idTokenClaims?.preferred_username ||
    idTokenClaims?.email ||
    idTokenClaims?.upn ||
    null;
  if (freshLoginHint && freshLoginHint !== loginHint) {
    await new Promise((resolve) =>
      chrome.storage.local.set(
        { [OUTLOOK_LOGIN_HINT_KEY]: freshLoginHint },
        resolve,
      ),
    );
  }

  await logOutlookDebug("auth-code-flow-success", {
    interactive,
    rt: tokenTail(tokenResponse.refresh_token),
    hasRefreshToken: !!tokenResponse.refresh_token,
    expiresIn: tokenResponse.expires_in,
    grantedScope: tokenResponse.scope,
    usedLoginHint: !!loginHint,
    loginHintUpdated: !!freshLoginHint && freshLoginHint !== loginHint,
  });
  return tokenResponse.access_token;
};

const performOutlookSignIn = async () => {
  // prompt=consent (not select_account): the debug log showed Microsoft
  // granting every requested scope EXCEPT offline_access, which meant no
  // durable refresh token — the one returned died within 2 minutes
  // (AADSTS70000 "grant is expired") and forced a re-login every hour.
  // offline_access is only granted through the consent dialog; an earlier
  // consent to this app that predates the offline_access scope is never
  // upgraded silently, so force the dialog to get it actually granted.
  const accessToken = await runOutlookAuthCodeFlow({
    interactive: true,
    prompt: "consent",
  });
  // Diagnostic probes: exercise the brand-new refresh token at +2min and
  // +30min so the debug log shows whether it dies on a fixed clock
  // (policy-based expiry) or was never usable at all — without waiting for
  // the natural ~1hr expiry.
  chrome.alarms.create(OUTLOOK_PROBE_ALARM_2MIN, { delayInMinutes: 2 });
  chrome.alarms.create(OUTLOOK_PROBE_ALARM_30MIN, { delayInMinutes: 30 });
  return accessToken;
};
