import { quotaIdFor } from "./verifyCaller.js";
import { RequestError, validateAskBody } from "./validate.js";

// POST / — one Ask request from the extension.
//
//   Authorization: Bearer <access token of a connected Google/Outlook account>
//   X-Calendario-Account: google | outlook
//   { system, messages }
//
// → 200 { text, remaining }, or { error: code } with:
//   401 auth · 400 bad_request · 413 too_long · 422 refusal ·
//   429 quota (this person, `resetsAt`) / busy (everyone) · 502/503 server/busy

// Who may call: the extension (any id — unpacked builds get their own; Edge
// calls its extension pages extension://) and the local dev server. The token
// check is what keeps others out; this only stops other websites from making
// a signed-in user's browser call it.
const isAllowedOrigin = (origin) =>
  !origin ||
  origin.startsWith("chrome-extension://") ||
  origin.startsWith("extension://") ||
  /^http:\/\/localhost(:\d+)?$/.test(origin);

const setCors = (req, res) => {
  const origin = req.get("origin");
  if (origin && isAllowedOrigin(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "authorization, content-type, x-calendario-account");
  res.set("Access-Control-Max-Age", "3600");
};

export const createAskHandler = ({ verifyCaller, quota, generate, log = console }) => async (req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).send("");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!isAllowedOrigin(req.get("origin"))) return res.status(403).json({ error: "origin" });

  let quotaId = null;
  let charged = false;
  try {
    const token = (req.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const provider = (req.get("x-calendario-account") || "").toLowerCase();
    const userKey = await verifyCaller({ provider, token });
    quotaId = quotaIdFor(userKey);

    const { system, messages } = validateAskBody(req.body);
    const remaining = await quota.take(quotaId);
    charged = true;
    const text = await generate({ system, messages });
    return res.status(200).json({ text, remaining });
  } catch (error) {
    if (charged && error instanceof RequestError && error.status >= 500) {
      await quota.refund(quotaId).catch((refundError) => log.error("refund failed", refundError));
    }
    if (error instanceof RequestError) {
      if (error.status >= 500) log.error(error.code, error.message);
      const body = { error: error.code };
      if (error.status === 429) body.resetsAt = error.message;
      return res.status(error.status).json(body);
    }
    log.error("unexpected", error);
    if (charged) await quota.refund(quotaId).catch(() => {});
    return res.status(500).json({ error: "server" });
  }
};
