import { createHash } from "node:crypto";

// POST /feedback — the uninstall page's answer (gauravsuthar.com/calendario/uninstall).
//
//   { reason, details?, version?, lang? }  →  204, or { error } with
//   400 bad_request · 403 origin · 429 limit
//
// Anyone can call it (the person has just removed the extension, so there's
// no sign-in to check), so it only accepts the fixed reasons, short text, and
// a few answers a day from each address — counted under a hash, never stored.

export const REASONS = ["signin", "not_needed", "missing_feature", "buggy", "permissions", "other_tool", "other"];
const MAX_DETAILS = 1500;
const PER_ADDRESS_PER_DAY = 5;

const ORIGINS = new Set(["https://www.gauravsuthar.com", "https://gauravsuthar.com"]);
const isAllowedOrigin = (origin) => ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin || "");

const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const createFeedbackHandler = ({ db, FieldValue, globalDailyLimit = 500, now = () => new Date(), log = console }) => async (req, res) => {
  const origin = req.get("origin");
  if (isAllowedOrigin(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") return res.status(204).send("");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!isAllowedOrigin(origin)) return res.status(403).json({ error: "origin" });

  const body = req.body || {};
  if (!REASONS.includes(body.reason)) return res.status(400).json({ error: "bad_request" });
  const entry = {
    reason: body.reason,
    details: clean(body.details, MAX_DETAILS),
    version: clean(body.version, 20),
    lang: clean(body.lang, 12),
  };

  const at = now();
  const day = at.toISOString().slice(0, 10);
  const ip = (req.get("x-forwarded-for") || req.ip || "").split(",")[0].trim();
  const caller = createHash("sha256").update(`calendario-feedback:${ip}`).digest("hex").slice(0, 32);
  const mine = db.collection("feedbackLimits").doc(`${day}_${caller}`);
  const all = db.collection("feedbackLimits").doc(`${day}_all`);
  const expireAt = new Date(at.getTime() + 2 * 24 * 60 * 60 * 1000);

  try {
    await db.runTransaction(async (transaction) => {
      const [mineSnap, allSnap] = await Promise.all([transaction.get(mine), transaction.get(all)]);
      const used = mineSnap.exists ? mineSnap.get("count") || 0 : 0;
      const usedByAll = allSnap.exists ? allSnap.get("count") || 0 : 0;
      if (used >= PER_ADDRESS_PER_DAY || usedByAll >= globalDailyLimit) {
        const error = new Error("limit");
        error.limit = true;
        throw error;
      }
      transaction.set(mine, { count: used + 1, expireAt }, { merge: true });
      transaction.set(all, { count: usedByAll + 1, expireAt }, { merge: true });
      transaction.set(db.collection("uninstallFeedback").doc(), { ...entry, createdAt: FieldValue.serverTimestamp() });
    });
    return res.status(204).send("");
  } catch (error) {
    if (error.limit) return res.status(429).json({ error: "limit" });
    log.error("feedback failed", error);
    return res.status(500).json({ error: "server" });
  }
};
