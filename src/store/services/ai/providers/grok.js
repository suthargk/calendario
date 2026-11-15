import { AskError, postJson } from "../askError";

// Grok through xAI's OpenAI-compatible chat completions, with the user's
// own key.
export const GROK_MODEL = "grok-4.7";

export const sendGrok = async ({ apiKey, model, system, messages, signal }) => {
  const data = await postJson("https://api.x.ai/v1/chat/completions", {
    headers: { authorization: `Bearer ${apiKey}` },
    body: {
      model: model || GROK_MODEL,
      messages: [{ role: "system", content: system }, ...messages.map(({ role, content }) => ({ role, content }))],
      response_format: { type: "json_object" },
      max_tokens: 8000,
    },
    signal,
  });
  const message = data?.choices?.[0]?.message;
  if (message?.refusal) throw new AskError("refusal");
  return message?.content || "";
};
