import { AskError, postJson } from "../askError";

// ChatGPT through OpenAI's Responses API, with the user's own key. JSON mode
// keeps the reply a single object (the instructions describe its shape).
export const OPENAI_MODEL = "gpt-6-luna";

export const sendOpenAI = async ({ apiKey, model, system, messages, signal }) => {
  const data = await postJson("https://api.openai.com/v1/responses", {
    headers: { authorization: `Bearer ${apiKey}` },
    body: {
      model: model || OPENAI_MODEL,
      instructions: system,
      input: messages.map(({ role, content }) => ({ role, content })),
      text: { format: { type: "json_object" } },
      max_output_tokens: 8000,
    },
    signal,
  });
  const parts = (data?.output || []).flatMap((item) => item.content || []);
  if (parts.some((part) => part.type === "refusal")) throw new AskError("refusal");
  return parts
    .filter((part) => part.type === "output_text")
    .map((part) => part.text)
    .join("");
};
