import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createAskHandler } from "../src/handler.js";
import { createQuota } from "../src/quota.js";
import { createCallerVerifier, decodeJwtPayload } from "../src/verifyCaller.js";
import { LIMITS, RequestError, validateAskBody } from "../src/validate.js";

const GOOGLE_IDS = ["calendario-chrome.apps.googleusercontent.com", "calendario-web.apps.googleusercontent.com"];
const OUTLOOK_ID = "outlook-app-id";

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

const jwt = (claims) =>
  ["e30", Buffer.from(JSON.stringify(claims)).toString("base64url"), "sig"].join(".");

// A tiny stand-in for Express's req/res.
const call = async (handler, { method = "POST", headers = {}, body } = {}) => {
  const lower = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  const req = { method, body, get: (name) => lower[name.toLowerCase()] };
  const res = {
    statusCode: 200,
    headers: {},
    body: undefined,
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
    send(value) {
      this.body = value;
      return this;
    },
  };
  await handler(req, res);
  return res;
};

// Firestore, just enough for quota.js.
const fakeDb = () => {
  const docs = new Map();
  const ref = (id) => ({ id });
  const snap = (id) => ({ exists: docs.has(id), get: (field) => docs.get(id)?.[field] });
  return {
    docs,
    collection: () => ({ doc: (id) => ref(id) }),
    runTransaction: async (fn) =>
      fn({
        get: async (r) => snap(r.id),
        set: (r, value) => docs.set(r.id, { ...docs.get(r.id), ...value }),
      }),
  };
};
const FieldValue = { increment: (n) => ({ increment: n }) };

describe("validateAskBody", () => {
  it("keeps just the system prompt and the chat", () => {
    const body = validateAskBody({ system: "s", messages: [{ role: "user", content: "hi", extra: 1 }], model: "x" });
    assert.deepEqual(body, { system: "s", messages: [{ role: "user", content: "hi" }] });
  });
  it("refuses other roles and oversized requests", () => {
    assert.throws(() => validateAskBody({ system: "s", messages: [{ role: "system", content: "x" }] }), RequestError);
    assert.throws(
      () => validateAskBody({ system: "s", messages: [{ role: "user", content: "x".repeat(LIMITS.messageChars + 1) }] }),
      (error) => error.status === 413,
    );
    assert.throws(() => validateAskBody({ system: "", messages: [] }), (error) => error.status === 400);
  });
});

describe("createCallerVerifier", () => {
  it("accepts a Google token issued to Calendario, and caches it", async () => {
    let calls = 0;
    const verify = createCallerVerifier({
      googleClientIds: GOOGLE_IDS,
      outlookClientId: OUTLOOK_ID,
      fetch: async () => {
        calls += 1;
        return json(200, { azp: GOOGLE_IDS[1], sub: "123", expires_in: "3000" });
      },
    });
    assert.equal(await verify({ provider: "google", token: "t" }), "google:123");
    assert.equal(await verify({ provider: "google", token: "t" }), "google:123");
    assert.equal(calls, 1);
  });
  it("refuses a Google token minted for another app", async () => {
    const verify = createCallerVerifier({
      googleClientIds: GOOGLE_IDS,
      outlookClientId: OUTLOOK_ID,
      fetch: async () => json(200, { azp: "someone-else", sub: "123", expires_in: "3000" }),
    });
    await assert.rejects(verify({ provider: "google", token: "t" }), (error) => error.status === 401);
  });
  it("refuses a token Google rejects", async () => {
    const verify = createCallerVerifier({
      googleClientIds: GOOGLE_IDS,
      outlookClientId: OUTLOOK_ID,
      fetch: async () => json(400, { error: "invalid_token" }),
    });
    await assert.rejects(verify({ provider: "google", token: "t" }), (error) => error.code === "auth");
  });
  it("checks an Outlook token's app before asking Graph", async () => {
    let graphCalls = 0;
    const verify = createCallerVerifier({
      googleClientIds: GOOGLE_IDS,
      outlookClientId: OUTLOOK_ID,
      fetch: async () => {
        graphCalls += 1;
        return json(200, { id: "me-1" });
      },
    });
    const exp = Math.floor(Date.now() / 1000) + 3600;
    await assert.rejects(verify({ provider: "outlook", token: jwt({ appid: "other", exp }) }), (error) => error.status === 401);
    assert.equal(graphCalls, 0);
    assert.equal(await verify({ provider: "outlook", token: jwt({ appid: OUTLOOK_ID, tid: "t1", exp }) }), "outlook:t1:me-1");
  });
  it("refuses unknown account types and missing tokens", async () => {
    const verify = createCallerVerifier({ googleClientIds: GOOGLE_IDS, outlookClientId: OUTLOOK_ID, fetch: async () => json(200, {}) });
    await assert.rejects(verify({ provider: "zoom", token: "t" }), (error) => error.status === 401);
    await assert.rejects(verify({ provider: "google", token: "" }), (error) => error.status === 401);
  });
  it("reads JWT claims", () => {
    assert.deepEqual(decodeJwtPayload(jwt({ appid: "a" })), { appid: "a" });
    assert.equal(decodeJwtPayload("nope"), null);
  });
});

describe("createQuota", () => {
  it("counts per person and refuses past the daily limit", async () => {
    const db = fakeDb();
    const quota = createQuota({ db, FieldValue, dailyLimit: 2, globalDailyLimit: 100, now: () => new Date("2026-11-15T10:00:00Z") });
    assert.equal(await quota.take("p1"), 1);
    assert.equal(await quota.take("p1"), 0);
    await assert.rejects(quota.take("p1"), (error) => error.status === 429 && error.code === "quota" && error.message === "2026-11-16T00:00:00.000Z");
    assert.equal(await quota.take("p2"), 1);
    assert.equal(db.docs.get("2026-11-15_all").count, 3);
  });
  it("stops everyone at the global cap", async () => {
    const quota = createQuota({ db: fakeDb(), FieldValue, dailyLimit: 10, globalDailyLimit: 1 });
    await quota.take("a");
    await assert.rejects(quota.take("b"), (error) => error.code === "busy");
  });
});

describe("ask handler", () => {
  const quiet = { error: () => {} };
  const setup = ({ verifyCaller, generate, take } = {}) => {
    const refunds = [];
    const handler = createAskHandler({
      verifyCaller: verifyCaller || (async () => "google:1"),
      quota: { take: take || (async () => 29), refund: async (id) => refunds.push(id) },
      generate: generate || (async () => '{"steps":[]}'),
      log: quiet,
    });
    return { handler, refunds };
  };
  const good = {
    headers: { origin: "chrome-extension://abc", authorization: "Bearer tok", "x-calendario-account": "google" },
    body: { system: "s", messages: [{ role: "user", content: "hi" }] },
  };

  it("answers with the model's text and what's left", async () => {
    const res = await call(setup().handler, good);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { text: '{"steps":[]}', remaining: 29 });
    assert.equal(res.headers["Access-Control-Allow-Origin"], "chrome-extension://abc");
  });
  it("answers the CORS preflight", async () => {
    const res = await call(setup().handler, { ...good, method: "OPTIONS" });
    assert.equal(res.statusCode, 204);
  });
  it("lets Edge's extension pages in", async () => {
    const res = await call(setup().handler, { ...good, headers: { ...good.headers, origin: "extension://abcdef" } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["Access-Control-Allow-Origin"], "extension://abcdef");
  });
  it("turns away other websites", async () => {
    const res = await call(setup().handler, { ...good, headers: { ...good.headers, origin: "https://evil.example" } });
    assert.equal(res.statusCode, 403);
  });
  it("passes on a refused sign-in as 401", async () => {
    const { handler } = setup({
      verifyCaller: async () => {
        throw new RequestError(401, "auth");
      },
    });
    const res = await call(handler, good);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { error: "auth" });
  });
  it("says when the daily allowance resets", async () => {
    const { handler } = setup({
      take: async () => {
        throw new RequestError(429, "quota", "2026-11-16T00:00:00.000Z");
      },
    });
    const res = await call(handler, good);
    assert.equal(res.statusCode, 429);
    assert.deepEqual(res.body, { error: "quota", resetsAt: "2026-11-16T00:00:00.000Z" });
  });
  it("gives the request back when Gemini fails, not when it refuses", async () => {
    const failing = setup({
      generate: async () => {
        throw new RequestError(502, "server", "boom");
      },
    });
    assert.equal((await call(failing.handler, good)).statusCode, 502);
    assert.equal(failing.refunds.length, 1);

    const refusing = setup({
      generate: async () => {
        throw new RequestError(422, "refusal");
      },
    });
    assert.equal((await call(refusing.handler, good)).statusCode, 422);
    assert.equal(refusing.refunds.length, 0);
  });
  it("doesn't charge for a malformed request", async () => {
    let taken = 0;
    const { handler } = setup({
      take: async () => {
        taken += 1;
        return 1;
      },
    });
    const res = await call(handler, { ...good, body: { system: "s", messages: [] } });
    assert.equal(res.statusCode, 400);
    assert.equal(taken, 0);
  });
});

import { createFeedbackHandler } from "../src/feedback.js";

describe("feedback handler", () => {
  const fakeStore = () => {
    const docs = new Map();
    let auto = 0;
    const ref = (collection, id) => ({ id: `${collection}/${id ?? `auto${(auto += 1)}`}` });
    return {
      docs,
      collection: (name) => ({ doc: (id) => ref(name, id) }),
      runTransaction: async (fn) => {
        const writes = [];
        await fn({
          get: async (r) => ({ exists: docs.has(r.id), get: (f) => docs.get(r.id)?.[f] }),
          set: (r, value) => writes.push([r.id, value]),
        });
        writes.forEach(([id, value]) => docs.set(id, { ...docs.get(id), ...value }));
      },
    };
  };
  const FieldValue = { serverTimestamp: () => "now" };
  const send = (handler, { origin = "https://www.gauravsuthar.com", body, ip = "1.2.3.4", method = "POST" } = {}) =>
    call(handler, { method, headers: { origin, "x-forwarded-for": ip }, body });

  it("saves a valid answer, trimmed to its fields", async () => {
    const db = fakeStore();
    const res = await send(createFeedbackHandler({ db, FieldValue }), { body: { reason: "buggy", details: "  It crashed  ", version: "1.0.29", lang: "en", extra: "x" } });
    assert.equal(res.statusCode, 204);
    const saved = [...db.docs.entries()].find(([id]) => id.startsWith("uninstallFeedback/"))[1];
    assert.deepEqual(saved, { reason: "buggy", details: "It crashed", version: "1.0.29", lang: "en", createdAt: "now" });
    assert.equal(res.headers["Access-Control-Allow-Origin"], "https://www.gauravsuthar.com");
  });
  it("refuses unknown reasons and other sites", async () => {
    const handler = createFeedbackHandler({ db: fakeStore(), FieldValue });
    assert.equal((await send(handler, { body: { reason: "spam" } })).statusCode, 400);
    assert.equal((await send(handler, { origin: "https://evil.example", body: { reason: "buggy" } })).statusCode, 403);
  });
  it("limits each address to a few answers a day", async () => {
    const handler = createFeedbackHandler({ db: fakeStore(), FieldValue });
    for (let k = 0; k < 5; k += 1) assert.equal((await send(handler, { body: { reason: "other" } })).statusCode, 204);
    assert.equal((await send(handler, { body: { reason: "other" } })).statusCode, 429);
    assert.equal((await send(handler, { body: { reason: "other" }, ip: "5.6.7.8" })).statusCode, 204);
  });
  it("answers the preflight", async () => {
    const res = await send(createFeedbackHandler({ db: fakeStore(), FieldValue }), { method: "OPTIONS" });
    assert.equal(res.statusCode, 204);
  });
});
