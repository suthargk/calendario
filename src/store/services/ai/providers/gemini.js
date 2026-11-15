import { AskError, postJson } from "../askError";

// Gemini through the Gemini API's generateContent, with the user's own key.
export const GEMINI_MODEL = "gemini-3.8-flash";

export const sendGemini = async ({ apiKey, model, system, messages, signal }) => {
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || GEMINI_MODEL)}:generateContent`,
    {
      headers: { "x-goog-api-key": apiKey },
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(({ role, content }) => ({
          role: role === "assistant" ? "model" : "user",
          parts: [{ text: content }],
        })),
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8000 },
      },
      signal,
    },
  );
  if (data?.promptFeedback?.blockReason) throw new AskError("refusal");
  const candidate = data?.candidates?.[0];
  if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT") {
    throw new AskError("refusal");
  }
  return (candidate?.content?.parts || []).map((part) => part.text || "").join("");
};
