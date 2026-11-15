import { AskError } from "./askError";
import { parseModelJson } from "./askPlan";
import { getProvider } from "./providers";

// One request to whichever AI the user picked, turning their words into a
// Plan (askPlan.js). Text that isn't valid JSON gets one retry with a
// reminder before giving up with "invalid".
export const requestPlan = async ({ settings, system, messages, signal, language }) => {
  const provider = getProvider(settings.provider);
  const ask = async (list) =>
    parseModelJson(
      await provider.send({
        apiKey: settings.keys?.[provider.id]?.trim(),
        model: settings.models?.[provider.id]?.trim() || provider.defaultModel,
        system,
        messages: list,
        signal,
        language,
      }),
    );
  try {
    const first = await ask(messages);
    if (first) return first;
    const retry = await ask([
      ...messages,
      { role: "user", content: "Reply with only the JSON object described in the instructions." },
    ]);
    if (retry) return retry;
    throw new AskError("invalid");
  } catch (error) {
    if (error instanceof AskError) throw error;
    throw new AskError("server", error?.message);
  }
};

export { AskError };
