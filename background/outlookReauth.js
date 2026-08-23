/* exported silentOutlookReauth, attemptInteractiveOutlookRecovery */

// Single-flight guard for silent re-auth, for the same reason as
// outlookRefreshPromise in outlookTokenRefresh.js: the badge alarm and a
// popup request can both hit an invalid_grant at the same moment.
let outlookSilentReauthPromise = null;

// Resolves to { accessToken, definitive }. `definitive` is only true when
// Microsoft itself refused (login_required, consent_required, ...) or
// Chrome reported that user interaction is required — the session is
// really over. A network failure (offline, DNS, timeout) resolves with
// definitive: false so callers keep the stored tokens and retry later.
const silentOutlookReauth = () => {
  if (!outlookSilentReauthPromise) {
    outlookSilentReauthPromise = (async () => {
      await logOutlookDebug("silent-reauth-attempt");
      try {
        const accessToken = await runOutlookAuthCodeFlow({
          interactive: false,
          prompt: "none",
        });
        await logOutlookDebug("silent-reauth-success");
        return { accessToken, definitive: false };
      } catch (error) {
        const definitive =
          !!error?.oauthError ||
          /interaction required/i.test(error?.message || "");
        await logOutlookDebug("silent-reauth-failed", {
          message: error?.message,
          definitive,
        });
        return { accessToken: null, definitive };
      }
    })().finally(() => {
      outlookSilentReauthPromise = null;
    });
  }
  return outlookSilentReauthPromise;
};

// Last-resort recovery when the silent (prompt=none) refresh definitively
// fails: SPA-issued refresh tokens are bound to the browser's Microsoft SSO
// session (capped ~24h, sometimes shorter), so this isn't rare. Rather than
// dropping straight to the signed-out screen, flash a real — but normally
// instant — interactive window: if the browser still holds a live Microsoft
// login cookie (the common case; only the extension's own session-bound
// token actually died), Microsoft redirects back immediately with no
// credential prompt. Only worth trying when a human is at the popup to see
// the (brief) window; the background badge alarm never calls this, since
// popping a login window while the user is off doing something else would
// just be disruptive for no visible benefit.
let outlookInteractiveRecoveryPromise = null;

const attemptInteractiveOutlookRecovery = () => {
  if (!outlookInteractiveRecoveryPromise) {
    outlookInteractiveRecoveryPromise = (async () => {
      await logOutlookDebug("auto-interactive-reauth-attempt");
      try {
        const accessToken = await runOutlookAuthCodeFlow({
          interactive: true,
          prompt: "",
        });
        await logOutlookDebug("auto-interactive-reauth-success");
        return accessToken;
      } catch (error) {
        await logOutlookDebug("auto-interactive-reauth-failed", {
          message: error?.message,
        });
        return null;
      }
    })().finally(() => {
      outlookInteractiveRecoveryPromise = null;
    });
  }
  return outlookInteractiveRecoveryPromise;
};
