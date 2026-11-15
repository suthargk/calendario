import { OPS } from "../askPlan";
import { AskError } from "../askError";

// Gemini Nano, Chrome's built-in model (the Prompt API's `LanguageModel`).
// Runs on the device: no key, nothing leaves the browser. Chrome has to
// download the model once, and that download must start from a click
// (downloadNano, called from Settings).

export const NANO_LANGUAGES = ["en", "es", "ja", "de", "fr"];

const api = () => (typeof globalThis !== "undefined" ? globalThis.LanguageModel : undefined);
const languageFor = (language) => (NANO_LANGUAGES.includes(language) ? language : "en");
const options = (language) => {
  const lang = languageFor(language);
  return {
    expectedInputs: [{ type: "text", languages: [lang] }],
    expectedOutputs: [{ type: "text", languages: [lang] }],
  };
};

// "unsupported" (no Prompt API here) | "unavailable" (this device can't run
// it) | "downloadable" | "downloading" | "available".
export const nanoStatus = async (language = "en") => {
  const LanguageModel = api();
  if (!LanguageModel) return "unsupported";
  try {
    return await LanguageModel.availability(options(language));
  } catch {
    return "unavailable";
  }
};

// Starts (or finishes) the one-time download. Call from a click handler.
// `onProgress` gets 0–1.
export const downloadNano = async (language = "en", onProgress = () => {}) => {
  const LanguageModel = api();
  if (!LanguageModel) throw new AskError("nano_unavailable");
  const session = await LanguageModel.create({
    ...options(language),
    monitor(monitor) {
      monitor.addEventListener("downloadprogress", (event) => onProgress(event.loaded));
    },
  });
  session.destroy();
};

// A light shape so the small model keeps to the Plan (askPlan.js still
// checks every field). Not sent as input: the instructions describe it.
const PLAN_SCHEMA = {
  type: "object",
  properties: {
    steps: {
      type: "array",
      items: { type: "object", properties: { op: { type: "string", enum: OPS } }, required: ["op"] },
    },
    clarify: { type: ["object", "null"] },
    assumptions: { type: "array", items: { type: "string" } },
  },
  required: ["steps"],
};

// One session per system prompt and language, cloned per request so each
// request starts from the instructions without re-reading them.
let base = null;
const baseSession = async (system, language) => {
  if (base && base.system === system && base.language === language) return base.session;
  base?.session.destroy();
  const session = await api().create({ ...options(language), initialPrompts: [{ role: "system", content: system }] });
  base = { system, language, session };
  return session;
};

export const sendNano = async ({ system, messages, signal, language }) => {
  if ((await nanoStatus(language)) !== "available") throw new AskError("nano_unavailable");
  let session;
  try {
    session = await (await baseSession(system, languageFor(language))).clone({ signal });
    return await session.prompt(
      messages.map(({ role, content }) => ({ role, content })),
      { responseConstraint: PLAN_SCHEMA, omitResponseConstraintInput: true, signal },
    );
  } catch (error) {
    if (error?.name === "AbortError") throw new AskError("aborted");
    if (error?.name === "QuotaExceededError") throw new AskError("too_long");
    if (error instanceof AskError) throw error;
    throw new AskError("server", error?.message);
  } finally {
    session?.destroy();
  }
};
