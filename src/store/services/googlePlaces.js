import axios from 'axios';

// Location suggestions for the create-event sheet — the same Google Places
// autocomplete that powers the location field in Google Calendar itself.
// Unlike the Calendar and People APIs this one can't use the user's OAuth
// token (that would need the broad cloud-platform scope), so it takes an API
// key from the manifest's `places.api_key`, the way the OAuth client ids are
// read. Without one the field stays a plain text box.
const PLACES_AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const MAX_RESULTS = 5;
const MAX_CACHED_QUERIES = 50;

const resultCache = new Map();
let hasReportedFailure = false;

const getApiKey = () => {
  try {
    return chrome.runtime.getManifest().places?.api_key || '';
  } catch {
    return '';
  }
};

export const isPlacesConfigured = () => Boolean(getApiKey());

let hasReportedMissingKey = false;

// Without a key the location field silently stays a plain text box, which
// looks exactly like a bug — so say why, once, the first time someone types.
export const reportPlacesNotConfigured = () => {
  if (hasReportedMissingKey) return;
  hasReportedMissingKey = true;
  console.warn(
    '[Calendario] Location suggestions are off: no Places API key. Set "places.api_key" in manifest.json, rebuild, and reload the extension (see GOOGLE_AUTH_SETUP.md).'
  );
};

// Logged once per session (not per keystroke), spelling out what the console
// alone would otherwise leave to guesswork: which of the usual causes it is.
const reportFailure = (error) => {
  if (hasReportedFailure) return;
  hasReportedFailure = true;
  const body = error.response?.data?.error;
  console.warn(
    `[Calendario] Places autocomplete failed (${error.response?.status ?? 'no response'}): ${body?.message || error.message}`,
    'Check that "Places API (New)" is enabled with billing on the Cloud project, and that the key in manifest.json (places.api_key) allows it.'
  );
};

// Predictions for what's been typed, as { id, text, mainText, secondaryText }.
// `text` is the full one-line form ("Blue Bottle Coffee, Mint Plaza, San
// Francisco, CA, USA") — that's what Google Calendar puts in the field, and
// all the Calendar API's plain-string `location` can hold. Never throws: a
// failed lookup just means no suggestions. An aborted one rejects with the
// axios cancel error so callers can tell "superseded" from "empty".
export const searchPlaces = async (query, { language, signal } = {}) => {
  const apiKey = getApiKey();
  const input = query.trim();
  if (!apiKey || !input) return [];

  const cacheKey = `${language}|${input.toLowerCase()}`;
  if (resultCache.has(cacheKey)) return resultCache.get(cacheKey);

  try {
    const { data } = await axios.post(
      PLACES_AUTOCOMPLETE_URL,
      { input, ...(language && { languageCode: language }) },
      { headers: { 'X-Goog-Api-Key': apiKey }, signal }
    );

    // A prediction is either a place or a suggested search phrase; only
    // places make sense as somewhere an event happens.
    const results = (data.suggestions || [])
      .map(({ placePrediction }) => placePrediction)
      .filter(Boolean)
      .slice(0, MAX_RESULTS)
      .map((prediction) => ({
        id: prediction.placeId,
        text: prediction.text?.text || '',
        mainText: prediction.structuredFormat?.mainText?.text || prediction.text?.text || '',
        secondaryText: prediction.structuredFormat?.secondaryText?.text || '',
      }))
      .filter(({ text }) => text);

    if (resultCache.size >= MAX_CACHED_QUERIES) {
      resultCache.delete(resultCache.keys().next().value);
    }
    resultCache.set(cacheKey, results);
    return results;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    reportFailure(error);
    return [];
  }
};
