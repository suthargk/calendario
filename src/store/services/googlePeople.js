import axios from 'axios';

import {
  getChromeAuthToken,
  hasChromeIdentity,
  removeCachedChromeToken,
} from './googleChromeIdentity';

// Google's People API is where "who might I invite?" lives: saved contacts,
// the addresses you've merely emailed ("other contacts"), and — for Google
// Workspace accounts — the company directory. Each needs its own read-only
// scope, requested on first use rather than at sign-in (see
// googleChromeIdentity.js), so the calendar login is never disturbed.
export const PEOPLE_SCOPES = [
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
];

const PEOPLE_API = 'https://people.googleapis.com/v1';
const READ_MASK = 'names,emailAddresses,photos';
const PAGE_SIZE = 8;
const MAX_RESULTS = 8;

const DIRECTORY_SOURCES = [
  'DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE',
  'DIRECTORY_SOURCE_TYPE_DOMAIN_CONTACT',
];

let cachedToken = null;
let warmup = null;
const resultCache = new Map();
const reported = new Set();

// Why a People API call was refused. A 403 is the usual answer and means one
// of a few different things, which the caller handles differently:
//   "disabled" — the People API isn't switched on in the Cloud project;
//   "scope"    — the token doesn't carry the contacts scopes;
//   "other"    — anything else (not a Workspace user, quota, network…).
const describeFailure = (source, error) => {
  const body = error.response?.data?.error;
  const details = body?.details || [];
  const reason =
    details.find((detail) => detail.reason)?.reason || body?.errors?.[0]?.reason || '';
  const message = body?.message || error.message || '';

  let kind = 'other';
  if (reason === 'SERVICE_DISABLED' || reason === 'accessNotConfigured' || /has not been used|is disabled/i.test(message)) {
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
  resultCache.clear();
};

export const isPeopleApiSupported = () =>
  Boolean(hasChromeIdentity() && chrome.identity.getAuthToken);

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

const getPeople = async (path, params) => {
  const url = `${PEOPLE_API}/${path}?${params.toString()}`;
  const send = (token) => axios.get(url, { headers: { Authorization: `Bearer ${token}` } });

  try {
    return (await send(cachedToken || (await fetchToken(false)))).data;
  } catch (error) {
    if (error.response?.status !== 401) throw error;
    // An expired token: drop it and let Chrome mint a fresh one.
    await removeCachedChromeToken(cachedToken);
    return (await send(await fetchToken(false))).data;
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
    warmup = getPeople('people:searchContacts', buildParams('')).catch(() => {});
  }
  return warmup;
};

// Suggestions for what's been typed, from contacts, other contacts and the
// domain directory, run side by side. A source that fails just contributes
// nothing. `problem` is set when there's nothing to show *because* of a
// failure (worst first: "disabled", then "scope", then "other"), so the
// caller can say why. The directory is Workspace-only, so it's skipped for
// consumer accounts rather than left to fail.
const PROBLEM_ORDER = ['disabled', 'scope', 'other'];

export const searchPeople = async (rawQuery, { includeDirectory = true } = {}) => {
  const query = rawQuery.trim();
  if (!query) return { results: [], problem: null };
  const cacheKey = `${includeDirectory}:${query}`;
  if (resultCache.has(cacheKey)) return resultCache.get(cacheKey);

  await warmUpContacts();
  const requests = [
    ['contacts', () => getPeople('people:searchContacts', buildParams(query))],
    ['otherContacts', () => getPeople('otherContacts:search', buildParams(query))],
    ...(includeDirectory
      ? [[
          'directory',
          () =>
            getPeople(
              'people:searchDirectoryPeople',
              buildParams(query, DIRECTORY_SOURCES.map((source) => ['sources', source])),
            ),
        ]]
      : []),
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
  // The directory being refused says nothing about whether contacts work.
  const decisive = problems.filter(({ source }) => source !== 'directory');
  const problem =
    !results.length && decisive.length === requests.filter(([source]) => source !== 'directory').length
      ? PROBLEM_ORDER.find((kind) => decisive.some((entry) => entry.kind === kind))
      : null;

  const outcome = { results, problem: problem || null };
  if (!outcome.problem) resultCache.set(cacheKey, outcome);
  return outcome;
};
