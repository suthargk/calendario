import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let state;
vi.mock("../../../reducers", () => ({ default: { getState: () => state } }));
const refreshAccountToken = vi.fn();
vi.mock("../../accountAuth", () => ({ refreshAccountToken: (...args) => refreshAccountToken(...args) }));

const account = (id, token) => ({ id, status: "connected", access_token: token });
const reply = (body, status = 200) => ({ ok: status < 300, status, json: () => Promise.resolve(body) });
const args = { system: "SYSTEM", messages: [{ role: "user", content: "lunch tomorrow" }] };

let sendCalendario;
let fetchMock;
beforeAll(async () => {
  vi.stubEnv("VITE_CALENDARIO_AI_URL", "https://proxy.test/ask");
  ({ sendCalendario } = await import("./calendario"));
});
beforeEach(() => {
  state = { accounts: { google: [account("default", "g-token")], outlook: [account("o1", "o-token")] } };
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  refreshAccountToken.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("Calendario AI", () => {
  it("signs the request with the first Google account and reads the text", async () => {
    fetchMock.mockResolvedValue(reply({ text: '{"steps":[]}', remaining: 29 }));
    expect(await sendCalendario(args)).toBe('{"steps":[]}');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://proxy.test/ask");
    expect(init.headers.authorization).toBe("Bearer g-token");
    expect(init.headers["x-calendario-account"]).toBe("google");
    expect(JSON.parse(init.body)).toEqual({ system: "SYSTEM", messages: args.messages });
  });

  it("falls back to an Outlook account", async () => {
    state.accounts.google = [];
    fetchMock.mockResolvedValue(reply({ text: "{}" }));
    await sendCalendario(args);
    expect(fetchMock.mock.calls[0][1].headers["x-calendario-account"]).toBe("outlook");
  });

  it("refreshes an expired token once and retries", async () => {
    refreshAccountToken.mockResolvedValue("fresh-token");
    fetchMock.mockResolvedValueOnce(reply({ error: "auth" }, 401)).mockResolvedValueOnce(reply({ text: "{}" }));
    expect(await sendCalendario(args)).toBe("{}");
    expect(refreshAccountToken).toHaveBeenCalledWith("google", "default");
    expect(fetchMock.mock.calls[1][1].headers.authorization).toBe("Bearer fresh-token");
  });

  it("names a used-up allowance and a missing account", async () => {
    fetchMock.mockResolvedValue(reply({ error: "quota", resetsAt: "2026-11-16T00:00:00.000Z" }, 429));
    await expect(sendCalendario(args)).rejects.toMatchObject({ code: "quota" });

    state.accounts = { google: [], outlook: [] };
    await expect(sendCalendario(args)).rejects.toMatchObject({ code: "signin" });
  });

  it("treats everyone's cap as a rate limit", async () => {
    fetchMock.mockResolvedValue(reply({ error: "busy" }, 429));
    await expect(sendCalendario(args)).rejects.toMatchObject({ code: "rate" });
  });
});
