import axios from 'axios';

import {
  clearAllCachedChromeTokens,
  getChromeAuthToken,
  hasChromeIdentity,
  removeCachedChromeToken,
  usesWebIdentity,
} from './googleChromeIdentity';

// Google's People API is where "who might I invite?" lives: saved contacts
// and the addresses you've merely emailed ("other contacts"). Each needs its
// own read-only scope, requested on first use rather than at sign-in (see
// googleChromeIdentity.js), so the calendar login is never disturbed.
export const PEOPLE_SCOPES = [
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/contacts.other.readonly',
];

const PEOPLE_API = 'https://people.googleapis.com/v1';
const READ_MASK = 'names,emailAddresses,photos';
const PAGE_SIZE = 8;
const MAX_RESULTS = 8;

let cachedToken = null;
let warmup = null;
const resultCache = new Map();
const reported = new Set();

// Why a People API call was refused. A 403 is the usual answer and means one
// of a few different things, which the caller handles differently:
//   "disabled" — the People API isn't switched on in the Cloud project;
//   "scope"    — the token doesn't carry the contacts scopes;
//   "auth"     — the token was rejected and Chrome can't mint a new one
//                silently (the grant was revoked, e.g. by signing out);
//   "other"    — anything else (not a Workspace user, quota, network…).
const describeFailure = (source, error) => {
  const body = error.response?.data?.error;
  const details = body?.details || [];
  const reason =
    details.find((detail) => detail.reason)?.reason || body?.errors?.[0]?.reason || '';
  const message = body?.message || error.message || '';

  let kind = 'other';
  if (error.lostAccess || error.response?.status === 401) {
    kind = 'auth';
  } else if (reason === 'SERVICE_DISABLED' || reason === 'accessNotConfigured' || /has not been used|is disabled/i.test(message)) {
    kind = 'disabled';
  } else if (reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' || /insufficient authentication scopes/i.test(message)) {
    kind = 'scope';
  }

  // Spelled out once per kind of failure so it's diagnosable from the
  // extension's console without noise on every keystroke.
  const key = `${source}:${kind}`;
  if (!reported.has(key)) {
    reported.add(key);
    const activationUrl = details.find((detail) => detail.metadata?.activationUrl)?.metadata.activationUrl;
    console.warn(
      `[Calendario] People API ${source} failed (${error.response?.status ?? 'no response'}, ${kind}): ${message}`,
      activationUrl ? `Enable it at ${activationUrl}` : ''
    );
  }
  return { source, kind };
};

// Drops the cached contacts token, e.g. when it turned out not to carry the
// right scopes, so the next attempt asks Chrome for a fresh one.
export const forgetPeopleToken = async () => {
  await removeCachedChromeToken(cachedToken);
  cachedToken = null;
  warmup = null;
  resultCache.clear();
};

// Forgets everything about the user's contact access, including whatever
// token Chrome still has cached for it. Called on sign-out: that revokes the
// Google grant, so a token left behind would look like access but be refused.
export const resetPeopleAccess = async () => {
  cachedToken = null;
  warmup = null;
  resultCache.clear();
  reported.clear();
  await clearAllCachedChromeTokens();
};

export const isPeopleApiSupported = () =>
  Boolean(hasChromeIdentity() && (chrome.identity.getAuthToken || usesWebIdentity()));

const fetchToken = async (interactive) => {
  cachedToken = await getChromeAuthToken({ interactive, scopes: PEOPLE_SCOPES });
  return cachedToken;
};

// Whether the user has already allowed contact access (no prompt).
export const hasPeopleAccess = async () => {
  if (!isPeopleApiSupported()) return false;
  try {
    await fetchToken(false);
    return true;
  } catch {
    return false;
  }
};

// Opens Google's consent screen; resolves true once access is granted.
export const requestPeopleAccess = async () => {
  if (!isPeopleApiSupported()) return false;
  try {
    await fetchToken(true);
    warmup = null;
    resultCache.clear();
    return true;
  } catch {
    return false;
  }
};

// A silent token for an API call. Failing to get one here, when access was
// believed granted, means the grant has gone since — tagged so it's reported
// as "auth" (ask again) rather than as an unexplained failure.
const silentToken = async () => {
  try {
    return await fetchToken(false);
  } catch (error) {
    error.lostAccess = true;
    throw error;
  }
};

const getPeople = async (path, params) => {
  const url = `${PEOPLE_API}/${path}?${params.toString()}`;
  const send = (token) => axios.get(url, { headers: { Authorization: `Bearer ${token}` } });

  try {
    return (await send(cachedToken || (await silentToken()))).data;
  } catch (error) {
    if (error.response?.status !== 401) throw error;
    // An expired token: drop it and let Chrome mint a fresh one.
    await removeCachedChromeToken(cachedToken);
    cachedToken = null;
    return (await send(await silentToken())).data;
  }
};

const buildParams = (query, extra = []) => {
  const params = new URLSearchParams({ query, readMask: READ_MASK, pageSize: String(PAGE_SIZE) });
  extra.forEach(([key, value]) => params.append(key, value));
  return params;
};

// One person from any of the three endpoints, reduced to what the guest list
// shows: an address, a name if there is one, and a photo unless it's Google's
// default silhouette.
const toSuggestion = (person) => {
  const emails = person?.emailAddresses || [];
  const email = (emails.find((entry) => entry.metadata?.primary) || emails[0])?.value;
  if (!email) return null;

  const names = person.names || [];
  const name = (names.find((entry) => entry.metadata?.primary) || names[0])?.displayName;
  const photo = (person.photos || []).find((entry) => entry.url && !entry.default);

  return { email: email.toLowerCase(), name: name || null, photoUrl: photo?.url || null };
};

// The same address can come back from more than one place; keep whichever
// entry knows the most about it.
const merge = (lists) => {
  const byEmail = new Map();
  lists.flat().forEach((suggestion) => {
    if (!suggestion) return;
    const existing = byEmail.get(suggestion.email);
    byEmail.set(suggestion.email, {
      email: suggestion.email,
      name: existing?.name || suggestion.name,
      photoUrl: existing?.photoUrl || suggestion.photoUrl,
    });
  });
  return [...byEmail.values()];
};

// Contacts (and their people-you've-emailed sibling) answer a search from a
// cache Google fills on the first, empty query — so send that once up front.
const warmUpContacts = () => {
  if (!warmup) {
    // A failed warm-up isn't kept, so it's tried again with the next search.
    warmup = getPeople('people:searchContacts', buildParams('')).catch(() => {
      warmup = null;
    });
  }
  return warmup;
};

// Suggestions for what's been typed, from contacts and other contacts, run
// side by side. A source that fails just contributes nothing. `problem` is
// set when there's nothing to show *because* of a failure (worst first:
// "disabled", "scope", "auth", then "other"), so the caller can say why.
const PROBLEM_ORDER = ['disabled', 'scope', 'auth', 'other'];

export const searchPeople = async (rawQuery) => {
  const query = rawQuery.trim();
  if (!query) return { results: [], problem: null };
  const cacheKey = query;
  if (resultCache.has(cacheKey)) return resultCache.get(cacheKey);

  await warmUpContacts();
  const requests = [
    ['contacts', () => getPeople('people:searchContacts', buildParams(query))],
    ['otherContacts', () => getPeople('otherContacts:search', buildParams(query))],
  ];

  const problems = [];
  const lists = await Promise.all(
    requests.map(async ([source, send]) => {
      try {
        const data = await send();
        const people = data.results ? data.results.map((entry) => entry.person) : data.people || [];
        return people.map(toSuggestion);
      } catch (error) {
        problems.push(describeFailure(source, error));
        return [];
      }
    }),
  );

  const results = merge(lists).slice(0, MAX_RESULTS);
  const problem =
    !results.length && problems.length === requests.length
      ? PROBLEM_ORDER.find((kind) => problems.some((entry) => entry.kind === kind))
      : null;

  const outcome = { results, problem: problem || null };
  if (!outcome.problem) resultCache.set(cacheKey, outcome);
  return outcome;
};
