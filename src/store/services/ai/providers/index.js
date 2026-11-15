import { CALENDARIO_AI_URL, sendCalendario } from "./calendario";
import { CLAUDE_MODEL, sendClaude } from "./claude";
import { GEMINI_MODEL, sendGemini } from "./gemini";
import { GROK_MODEL, sendGrok } from "./grok";
import { sendNano } from "./nano";
import { OPENAI_MODEL, sendOpenAI } from "./openai";

// Every AI Ask can use. Each `send` takes { apiKey, model, system, messages,
// signal, language } and resolves the reply's text (the Plan JSON). Names
// are brands, so they're not translated. `keyUrl` is the breadcrumb shown in
// the how-to steps; `keyPage` is what the "Open … keys page" button opens.
// `hosted`: Calendario's own (calendario.js), no key — listed first, and only
// in builds that know where its proxy is. `privacyName`: who the privacy
// notes say the request goes to, when that isn't just `name`.
export const AI_PROVIDERS = [
  ...(CALENDARIO_AI_URL
    ? [{ id: "calendario", name: "Calendario AI", maker: "Calendario", send: sendCalendario, defaultModel: null, hosted: true, privacyName: "Calendario AI (Google Gemini)" }]
    : []),
  { id: "claude", name: "Claude", maker: "Anthropic", send: sendClaude, defaultModel: CLAUDE_MODEL, keyUrl: "platform.claude.com › API keys", keyPage: "https://platform.claude.com/settings/keys", keyPlaceholder: "sk-ant-…" },
  { id: "openai", name: "ChatGPT", maker: "OpenAI", send: sendOpenAI, defaultModel: OPENAI_MODEL, keyUrl: "platform.openai.com › API keys", keyPage: "https://platform.openai.com/api-keys", keyPlaceholder: "sk-…" },
  { id: "gemini", name: "Gemini", maker: "Google", send: sendGemini, defaultModel: GEMINI_MODEL, keyUrl: "aistudio.google.com › Get API key", keyPage: "https://aistudio.google.com/apikey", keyPlaceholder: "AIza…", freeTier: true },
  { id: "grok", name: "Grok", maker: "xAI", send: sendGrok, defaultModel: GROK_MODEL, keyUrl: "console.x.ai › API keys", keyPage: "https://console.x.ai", keyPlaceholder: "xai-…" },
  { id: "nano", name: "Gemini Nano", maker: "Chrome", send: sendNano, defaultModel: null, onDevice: true },
];

export const getProvider = (id) => AI_PROVIDERS.find((provider) => provider.id === id) || AI_PROVIDERS[0];
