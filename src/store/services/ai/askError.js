// What can go wrong asking a model, the same for every provider. codes:
//   "auth" (key refused), "rate", "offline", "refusal", "invalid" (no usable
//   JSON), "server", "aborted", "nano_unavailable", "too_long", and for
//   Calendario AI "quota" (today's allowance used) and "signin" (no
//   connected account to sign the request with).
export class AskError extends Error {
  constructor(code, message = code) {
    super(message);
    this.code = code;
  }
}

// An HTTP failure from a plain-fetch provider.
export const httpError = (status, message) => {
  if (status === 401 || status === 403) return new AskError("auth", message);
  if (status === 429) return new AskError("rate", message);
  return new AskError("server", message || `HTTP ${status}`);
};

// fetch() + JSON for the providers called without an SDK. Network failures
// become "offline", aborts "aborted", non-2xx answers an httpError.
export const postJson = async (url, { headers, body, signal }) => {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw new AskError("aborted");
    throw new AskError("offline", error?.message);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw httpError(response.status, data?.error?.message || data?.error || response.statusText);
  return data;
};
