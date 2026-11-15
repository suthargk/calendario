// The same invite can land in more than one connected account (both were
// invited). Keeps only the first copy (the default account's, since accounts
// are fetched in the order they were connected, Google before Outlook) so
// the meeting isn't listed twice. The other accounts' copies ride along on it
// as `otherCopies` (one per account), so each of those accounts can still
// answer the invite from the one card.
//
// Two copies are the same meeting when they share a start and either
//  - the provider's own event id (two accounts of one provider), or
//  - the invite's UID, which survives the trip between Google and Outlook
//    (Google's `iCalUID`, Graph's `iCalUId` — see normalizeInviteUid).

// Exchange ids its meetings with a hex "global object id". Its bytes 16–19
// hold the occurrence's date (zero for the series), and when the organizer is
// outside Exchange it carries their original UID after a "vCal-Uid" marker.
const EXCHANGE_UID_PREFIX = "040000008200E00074C5B7101A82E008";
const VCAL_UID_MARKER = "7643616C2D55696401000000"; // "vCal-Uid" + version 1

const decodeHexText = (hex) => {
  let text = "";
  for (let i = 0; i + 1 < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16);
    if (!code) break;
    text += String.fromCharCode(code);
  }
  return text;
};

export const normalizeInviteUid = (uid) => {
  if (typeof uid !== "string" || !uid.trim()) return "";
  const value = uid.trim();
  const upper = value.toUpperCase();
  if (!upper.startsWith(EXCHANGE_UID_PREFIX) || !/^[0-9A-F]+$/.test(upper)) {
    return value.toLowerCase();
  }
  const marker = upper.indexOf(VCAL_UID_MARKER);
  if (marker >= 0) {
    const original = decodeHexText(upper.slice(marker + VCAL_UID_MARKER.length));
    if (original) return original.toLowerCase();
  }
  return `${upper.slice(0, 32)}00000000${upper.slice(40)}`.toLowerCase();
};

const startOf = (event) => {
  const { dateTime, date } = event.start || {};
  if (dateTime) {
    const ms = Date.parse(dateTime);
    return Number.isNaN(ms) ? dateTime : String(ms);
  }
  return date || "";
};

const keysOf = (event) => {
  const start = startOf(event);
  const keys = [`${event.provider}:${event.id}:${start}`];
  const uid = normalizeInviteUid(event.iCalUID);
  if (uid) keys.push(`uid:${uid}:${start}`);
  return keys;
};

const accountOf = (event) => `${event.provider}:${event.accountId || "default"}`;

export const dropCrossAccountDuplicates = (items) => {
  const keptByKey = new Map();
  const copiesByIndex = new Map();
  const unique = [];
  items.forEach((event) => {
    const keys = keysOf(event);
    const account = accountOf(event);
    const kept = keys.map((key) => keptByKey.get(key)).find(Boolean);
    if (!kept || kept.account === account) {
      if (!kept) {
        const entry = { account, index: unique.length };
        keys.forEach((key) => keptByKey.set(key, entry));
      }
      unique.push(event);
      return;
    }
    const copies = copiesByIndex.get(kept.index) || [];
    if (!copies.some((copy) => accountOf(copy) === account)) {
      const copy = { ...event };
      delete copy.otherCopies;
      copies.push(copy);
    }
    copiesByIndex.set(kept.index, copies);
  });
  // Already-deduped lists (the reducer runs this again) keep what they carry.
  copiesByIndex.forEach((otherCopies, index) => {
    unique[index] = { ...unique[index], otherCopies };
  });
  return unique;
};
