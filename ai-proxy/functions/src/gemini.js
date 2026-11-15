import { RequestError } from "./validate.js";

// One generateContent call, built the way the extension's own Gemini
// provider builds it (src/store/services/ai/providers/gemini.js): JSON out,
// a fixed ceiling on output.
export const createGemini = ({ fetch = globalThis.fetch, apiKey, model }) => async ({ system, messages, signal }) => {
  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey() },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(({ role, content }) => ({
            role: role === "assistant" ? "model" : "user",
            parts: [{ text: content }],
          })),
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8000 },
        }),
        signal,
      },
    );
  } catch (error) {
    throw new RequestError(502, "server", `Gemini unreachable: ${error?.message}`);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // Gemini's own rate limit is the proxy being busy, not the person's quota.
    if (response.status === 429) throw new RequestError(503, "busy", "Gemini is rate limiting.");
    throw new RequestError(502, "server", data?.error?.message || `Gemini HTTP ${response.status}`);
  }
  if (data?.promptFeedback?.blockReason) throw new RequestError(422, "refusal");
  const candidate = data?.candidates?.[0];
  if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT") {
    throw new RequestError(422, "refusal");
  }
  return (candidate?.content?.parts || []).map((part) => part.text || "").join("");
};
