import Anthropic from "@anthropic-ai/sdk";

import { AskError } from "../askError";

// Claude through the official SDK. Runs in the popup with the user's own
// key, so the SDK's browser guard is lifted on purpose.
export const CLAUDE_MODEL = "claude-opus-5-5";
const MAX_TOKENS = 8000;

const toAskError = (error) => {
  if (error instanceof AskError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new AskError("aborted");
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AskError("auth", error.message);
  }
  if (error instanceof Anthropic.RateLimitError) return new AskError("rate", error.message);
  if (error instanceof Anthropic.APIConnectionError) return new AskError("offline", error.message);
  if (error instanceof Anthropic.APIError) return new AskError("server", error.message);
  return new AskError("server", error?.message);
};

// Resolves the reply's text.
export const sendClaude = async ({ apiKey, model, system, messages, signal }) => {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try {
    const response = await client.beta.messages.create(
      {
        model: model || CLAUDE_MODEL,
        max_tokens: MAX_TOKENS,
        // Reading a calendar request is quick work; low effort keeps it fast.
        output_config: { effort: "low" },
        // A false-positive refusal is retried on Anthropic's recommended
        // fallback model instead of failing the request.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system,
        messages,
      },
      { signal },
    );
    if (response.stop_reason === "refusal") throw new AskError("refusal");
    return response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("");
  } catch (error) {
    throw toAskError(error);
  }
};
