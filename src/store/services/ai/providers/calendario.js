import { AskError } from "../askError";

// "Calendario AI": Gemini on Calendario's own key, through the Firebase
// proxy in ai-proxy/. No key to add — the request is signed with the access
// token of one of the user's connected Google or Outlook accounts, which the
// proxy checks (and counts against a daily allowance). Only offered when the
// build knows where the proxy is (VITE_CALENDARIO_AI_URL).
export const CALENDARIO_AI_URL = (import.meta.env?.VITE_CALENDARIO_AI_URL || "").trim();

// Requests a day per person. Keep in step with DAILY_LIMIT in
// ai-proxy/functions/index.js — this one is only what Settings says.
export const CALENDARIO_AI_DAILY_LIMIT = 50;

// The first connected Google account, else the first Outlook one. Loaded
// lazily: the store needs a window, and tests import the providers bare.
const signedInAccount = async () => {
  const [{ default: store }, { selectActiveAccounts }] = await Promise.all([
    import("../../../reducers"),
    import("../../../selectors/accounts"),
  ]);
  const state = store.getState();
  for (const provider of ["google", "outlook"]) {
    const account = selectActiveAccounts(state, provider)[0];
    if (account) return { provider, id: account.id, token: account.access_token };
  }
  return null;
};

const refreshToken = async (account) => {
  const { refreshAccountToken } = await import("../../accountAuth");
  return refreshAccountToken(account.provider, account.id).catch(() => null);
};

const post = async ({ token, provider, system, messages, signal }) => {
  try {
    return await fetch(CALENDARIO_AI_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
        "x-calendario-account": provider,
      },
      body: JSON.stringify({ system, messages }),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw new AskError("aborted");
    throw new AskError("offline", error?.message);
  }
};

const ERROR_CODES = {
  auth: "signin",
  quota: "quota",
  busy: "rate",
  refusal: "refusal",
  too_long: "server",
};

export const sendCalendario = async ({ system, messages, signal }) => {
  if (!CALENDARIO_AI_URL) throw new AskError("server", "Calendario AI isn't set up in this build.");
  const account = await signedInAccount();
  if (!account) throw new AskError("signin");

  let response = await post({ token: account.token, provider: account.provider, system, messages, signal });
  // An expired token: refresh it once and try again.
  if (response.status === 401) {
    const fresh = await refreshToken(account);
    if (fresh) response = await post({ token: fresh, provider: account.provider, system, messages, signal });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AskError(ERROR_CODES[data?.error] || "server", data?.resetsAt || data?.error || `HTTP ${response.status}`);
  }
  return data?.text || "";
};
