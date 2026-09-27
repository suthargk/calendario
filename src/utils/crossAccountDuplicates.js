// The same invite can land in two connected accounts of one provider (both
// were invited) — same event id, same start. Keeps only the first copy (the
// default account's, since accounts are fetched in the order they were
// connected) so the meeting isn't listed twice.
export const dropCrossAccountDuplicates = (items) => {
  const firstAccountByEvent = new Map();
  return items.filter((event) => {
    const key = `${event.provider}:${event.id}:${event.start?.dateTime || event.start?.date || ""}`;
    const accountId = event.accountId || "default";
    if (!firstAccountByEvent.has(key)) {
      firstAccountByEvent.set(key, accountId);
      return true;
    }
    return firstAccountByEvent.get(key) === accountId;
  });
};
