import { createHash } from "node:crypto";

import { RequestError } from "./validate.js";

// Who's asking. Every request carries the access token of one of the user's
// connected calendar accounts (Google or Outlook). It's checked with the
// provider that issued it, and must have been issued to Calendario itself —
// a token minted for some other app doesn't get in. The answer is a stable
// per-person key for the daily quota; tokens and emails are never stored.

const CACHE_MS = 5 * 60 * 1000;
const CACHE_MAX = 5000;

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

// The claims of a JWT, unverified — only read after the token itself has
// been accepted by Microsoft Graph.
export const decodeJwtPayload = (token) => {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  } catch {
    return null;
  }
};

const unauthorized = (message) => new RequestError(401, "auth", message);

const verifyGoogle = async (token, { fetch, googleClientIds }) => {
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
  if (!response.ok) throw unauthorized("Google didn't accept the token.");
  const info = await response.json();
  const issuedTo = info.azp || info.aud;
  if (!googleClientIds.includes(issuedTo)) throw unauthorized("Token wasn't issued to Calendario.");
  if (!info.sub) throw unauthorized("Token has no user.");
  return { userKey: `google:${info.sub}`, expiresInMs: Number(info.expires_in || 0) * 1000 };
};

const verifyOutlook = async (token, { fetch, outlookClientId }) => {
  const claims = decodeJwtPayload(token);
  const issuedTo = claims?.appid || claims?.azp;
  if (issuedTo !== outlookClientId) throw unauthorized("Token wasn't issued to Calendario.");
  const response = await fetch("https://graph.microsoft.com/v1.0/me?$select=id", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw unauthorized("Microsoft didn't accept the token.");
  const me = await response.json();
  if (!me.id) throw unauthorized("Token has no user.");
  const expiresInMs = claims.exp ? claims.exp * 1000 - Date.now() : 0;
  return { userKey: `outlook:${claims.tid || "common"}:${me.id}`, expiresInMs };
};

export const createCallerVerifier = ({ fetch = globalThis.fetch, googleClientIds, outlookClientId, now = Date.now }) => {
  const cache = new Map();

  return async ({ provider, token }) => {
    if (!token) throw unauthorized("Missing token.");
    if (provider !== "google" && provider !== "outlook") throw unauthorized("Unknown account type.");
    const cacheKey = sha256(`${provider}:${token}`);
    const hit = cache.get(cacheKey);
    if (hit && hit.until > now()) return hit.userKey;

    const { userKey, expiresInMs } =
      provider === "google"
        ? await verifyGoogle(token, { fetch, googleClientIds })
        : await verifyOutlook(token, { fetch, outlookClientId });

    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(cacheKey, { userKey, until: now() + Math.max(0, Math.min(CACHE_MS, expiresInMs)) });
    return userKey;
  };
};

// The quota is kept under a hash, not the account id itself.
export const quotaIdFor = (userKey) => sha256(`calendario-ai:${userKey}`).slice(0, 40);
