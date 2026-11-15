import { RequestError } from "./validate.js";

// Requests per person per day (UTC), and for everyone together — the cap
// that keeps the bill bounded whatever happens. Kept in Firestore under
// `aiUsage/{day}_{quotaId}` and `aiUsage/{day}_all`; `expireAt` lets a TTL
// policy clear old days away.

export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);

const nextUtcMidnight = (date = new Date()) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));

export const createQuota = ({ db, FieldValue, dailyLimit, globalDailyLimit, now = () => new Date() }) => {
  const refs = (quotaId) => {
    const day = dayKey(now());
    return {
      user: db.collection("aiUsage").doc(`${day}_${quotaId}`),
      all: db.collection("aiUsage").doc(`${day}_all`),
    };
  };

  // Takes one request from today's allowance, or refuses with 429.
  // Resolves how many the person has left after this one.
  const take = async (quotaId) => {
    const { user, all } = refs(quotaId);
    const at = now();
    const expireAt = new Date(at.getTime() + 8 * 24 * 60 * 60 * 1000);
    return db.runTransaction(async (transaction) => {
      const [userSnap, allSnap] = await Promise.all([transaction.get(user), transaction.get(all)]);
      const used = userSnap.exists ? userSnap.get("count") || 0 : 0;
      const usedByAll = allSnap.exists ? allSnap.get("count") || 0 : 0;
      if (used >= dailyLimit) {
        throw new RequestError(429, "quota", nextUtcMidnight(at).toISOString());
      }
      if (usedByAll >= globalDailyLimit) {
        throw new RequestError(429, "busy", nextUtcMidnight(at).toISOString());
      }
      transaction.set(user, { count: used + 1, expireAt }, { merge: true });
      transaction.set(all, { count: usedByAll + 1, expireAt }, { merge: true });
      return dailyLimit - used - 1;
    });
  };

  // Gives a request back when Gemini itself failed — the person got nothing.
  const refund = async (quotaId) => {
    const { user, all } = refs(quotaId);
    await Promise.all([
      user.set({ count: FieldValue.increment(-1) }, { merge: true }),
      all.set({ count: FieldValue.increment(-1) }, { merge: true }),
    ]);
  };

  return { take, refund };
};
