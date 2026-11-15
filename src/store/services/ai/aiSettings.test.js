import { describe, expect, it, vi } from "vitest";

const stored = { value: null };
vi.mock("../storage", () => ({
  getStorageValue: vi.fn(() => Promise.resolve(stored.value)),
  setStorageValue: vi.fn((key, value) => {
    stored.value = value;
    return Promise.resolve();
  }),
}));

vi.stubGlobal("window", { dispatchEvent: vi.fn() });

const { getAiSettings, isAiConfigured, saveAiSettings } = await import("./aiSettings");

describe("aiSettings", () => {
  it("defaults to Claude with no keys", async () => {
    stored.value = null;
    expect(await getAiSettings()).toEqual({ provider: "claude", keys: {}, models: {} });
  });
  it("moves the first version's single key to keys.claude", async () => {
    stored.value = { apiKey: "sk-ant-old" };
    expect(await getAiSettings()).toEqual({ provider: "claude", keys: { claude: "sk-ant-old" }, models: {} });
  });
  it("merges keys and models per provider", async () => {
    stored.value = { provider: "claude", keys: { claude: "a" }, models: {} };
    const next = await saveAiSettings({ provider: "openai", keys: { openai: "b" }, models: { openai: "gpt-6-astra" } });
    expect(next).toEqual({ provider: "openai", keys: { claude: "a", openai: "b" }, models: { openai: "gpt-6-astra" } });
  });
  it("needs a key for cloud providers, none on device", () => {
    expect(isAiConfigured({ provider: "gemini", keys: { claude: "a" } })).toBe(false);
    expect(isAiConfigured({ provider: "gemini", keys: { gemini: "g" } })).toBe(true);
    expect(isAiConfigured({ provider: "nano", keys: {} })).toBe(true);
  });
});
