import { getStorageValue, setStorageValue } from "../storage";
import { AI_PROVIDERS, getProvider } from "./providers";

// The AI assistant's settings, kept in chrome.storage.local (never synced):
//
//   { provider: "calendario" | "claude" | "openai" | "gemini" | "grok" | "nano",
//     keys: { claude?, openai?, gemini?, grok? },   // the user's own API keys
//     models: { openai?, … } }                       // optional model overrides
//
// Only what the user types into Ask is sent to a cloud provider (see
// askPrompt.js); Gemini Nano runs on the device.
export const AI_SETTINGS_KEY = "ai_settings";
export const AI_SETTINGS_CHANGE_EVENT = "calendario:ai-settings-change";

// Calendario AI when this build has it: Ask then works without any setup.
const DEFAULTS = { provider: AI_PROVIDERS.some((provider) => provider.hosted) ? "calendario" : "claude", keys: {}, models: {} };

// The first version kept one Claude key as `apiKey`.
const migrate = (stored) => {
  if (!stored) return { ...DEFAULTS };
  const { apiKey, ...rest } = stored;
  const settings = { ...DEFAULTS, ...rest, keys: { ...(rest.keys || {}) }, models: { ...(rest.models || {}) } };
  if (apiKey && !settings.keys.claude) settings.keys.claude = apiKey;
  return settings;
};

export const getAiSettings = async () => migrate(await getStorageValue(AI_SETTINGS_KEY, null));

export const saveAiSettings = async (patch) => {
  const current = await getAiSettings();
  const next = {
    ...current,
    ...patch,
    keys: { ...current.keys, ...(patch.keys || {}) },
    models: { ...current.models, ...(patch.models || {}) },
  };
  await setStorageValue(AI_SETTINGS_KEY, next);
  window.dispatchEvent(new CustomEvent(AI_SETTINGS_CHANGE_EVENT, { detail: next }));
  return next;
};

export const isAiConfigured = (settings) => {
  if (!settings) return false;
  const provider = getProvider(settings.provider);
  return provider.onDevice || provider.hosted || Boolean(settings.keys?.[provider.id]?.trim());
};
