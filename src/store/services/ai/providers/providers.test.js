import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requestPlan } from "../askModel";
import { sendGemini } from "./gemini";
import { sendGrok } from "./grok";
import { sendNano } from "./nano";
import { sendOpenAI } from "./openai";

const system = "SYSTEM";
const messages = [
  { role: "user", content: "first" },
  { role: "assistant", content: "{\"steps\":[]}" },
  { role: "user", content: "lunch tomorrow" },
];
const reply = (body, status = 200) => ({ ok: status < 300, status, statusText: "x", json: () => Promise.resolve(body) });

let fetchMock;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1);
  return { url, headers: init.headers, body: JSON.parse(init.body) };
};

describe("OpenAI (Responses API)", () => {
  it("sends instructions, the conversation and JSON mode, and reads output_text", async () => {
    fetchMock.mockResolvedValue(reply({ output: [{ type: "message", content: [{ type: "output_text", text: "{\"a\":1}" }] }] }));
    const text = await sendOpenAI({ apiKey: "sk-1", system, messages });
    const { url, headers, body } = lastCall();
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(headers.authorization).toBe("Bearer sk-1");
    expect(body).toMatchObject({ model: "gpt-6-luna", instructions: system, text: { format: { type: "json_object" } } });
    expect(body.input).toEqual(messages);
    expect(text).toBe("{\"a\":1}");
  });
  it("uses a model override and maps refusals and bad keys", async () => {
    fetchMock.mockResolvedValue(reply({ output: [{ content: [{ type: "refusal", refusal: "no" }] }] }));
    await expect(sendOpenAI({ apiKey: "k", model: "gpt-6-astra", system, messages })).rejects.toMatchObject({ code: "refusal" });
    expect(lastCall().body.model).toBe("gpt-6-astra");
    fetchMock.mockResolvedValue(reply({ error: { message: "Incorrect API key" } }, 401));
    await expect(sendOpenAI({ apiKey: "k", system, messages })).rejects.toMatchObject({ code: "auth" });
  });
});

describe("Gemini (generateContent)", () => {
  it("sends the key header, systemInstruction, model roles and JSON mime type", async () => {
    fetchMock.mockResolvedValue(reply({ candidates: [{ content: { parts: [{ text: "{\"steps\":" }, { text: "[]}" }] } }] }));
    const text = await sendGemini({ apiKey: "AIza", system, messages });
    const { url, headers, body } = lastCall();
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent");
    expect(headers["x-goog-api-key"]).toBe("AIza");
    expect(body.systemInstruction).toEqual({ parts: [{ text: system }] });
    expect(body.contents.map((item) => item.role)).toEqual(["user", "model", "user"]);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(text).toBe("{\"steps\":[]}");
  });
  it("treats a safety stop or blocked prompt as a refusal, 429 as rate", async () => {
    fetchMock.mockResolvedValue(reply({ candidates: [{ finishReason: "SAFETY" }] }));
    await expect(sendGemini({ apiKey: "k", system, messages })).rejects.toMatchObject({ code: "refusal" });
    fetchMock.mockResolvedValue(reply({ promptFeedback: { blockReason: "OTHER" } }));
    await expect(sendGemini({ apiKey: "k", system, messages })).rejects.toMatchObject({ code: "refusal" });
    fetchMock.mockResolvedValue(reply({ error: { message: "quota" } }, 429));
    await expect(sendGemini({ apiKey: "k", system, messages })).rejects.toMatchObject({ code: "rate" });
  });
});

describe("Grok (chat completions)", () => {
  it("puts the system prompt first and asks for a JSON object", async () => {
    fetchMock.mockResolvedValue(reply({ choices: [{ message: { content: "{}" } }] }));
    await sendGrok({ apiKey: "xai-1", system, messages });
    const { url, headers, body } = lastCall();
    expect(url).toBe("https://api.x.ai/v1/chat/completions");
    expect(headers.authorization).toBe("Bearer xai-1");
    expect(body.model).toBe("grok-4.7");
    expect(body.messages[0]).toEqual({ role: "system", content: system });
    expect(body.messages).toHaveLength(4);
    expect(body.response_format).toEqual({ type: "json_object" });
  });
  it("reports a network failure as offline", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(sendGrok({ apiKey: "k", system, messages })).rejects.toMatchObject({ code: "offline" });
  });
});

describe("Gemini Nano (Prompt API)", () => {
  it("is unavailable without the Prompt API", async () => {
    await expect(sendNano({ system, messages, language: "en" })).rejects.toMatchObject({ code: "nano_unavailable" });
  });
  it("clones a session holding the instructions and prompts with a response constraint", async () => {
    const clone = { prompt: vi.fn(() => Promise.resolve("{\"steps\":[]}")), destroy: vi.fn() };
    const base = { clone: vi.fn(() => Promise.resolve(clone)), destroy: vi.fn() };
    const LanguageModel = { availability: vi.fn(() => Promise.resolve("available")), create: vi.fn(() => Promise.resolve(base)) };
    vi.stubGlobal("LanguageModel", LanguageModel);
    const text = await sendNano({ system, messages, language: "hi" });
    expect(text).toBe("{\"steps\":[]}");
    const createOptions = LanguageModel.create.mock.calls[0][0];
    expect(createOptions.initialPrompts).toEqual([{ role: "system", content: system }]);
    // Hindi isn't supported on device, so English is declared.
    expect(createOptions.expectedInputs).toEqual([{ type: "text", languages: ["en"] }]);
    const [input, options] = clone.prompt.mock.calls[0];
    expect(input).toEqual(messages);
    expect(options.omitResponseConstraintInput).toBe(true);
    expect(options.responseConstraint.required).toEqual(["steps"]);
    expect(clone.destroy).toHaveBeenCalled();
  });
});

describe("requestPlan", () => {
  it("routes to the chosen provider with its own key and model", async () => {
    fetchMock.mockResolvedValue(reply({ choices: [{ message: { content: "{\"steps\":[]}" } }] }));
    const plan = await requestPlan({
      settings: { provider: "grok", keys: { grok: " xai-9 ", claude: "sk-ant" }, models: { grok: "grok-4.3" } },
      system,
      messages,
    });
    expect(plan).toEqual({ steps: [] });
    expect(lastCall().headers.authorization).toBe("Bearer xai-9");
    expect(lastCall().body.model).toBe("grok-4.3");
  });
  it("retries once when the reply isn't JSON, then gives up", async () => {
    fetchMock.mockResolvedValue(reply({ choices: [{ message: { content: "Sure! Here you go." } }] }));
    await expect(
      requestPlan({ settings: { provider: "grok", keys: { grok: "k" }, models: {} }, system, messages }),
    ).rejects.toMatchObject({ code: "invalid" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
