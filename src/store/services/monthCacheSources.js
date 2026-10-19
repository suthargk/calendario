import { accountKey, DEFAULT_ACCOUNT_ID, PROVIDERS } from '../selectors/accounts';
import { eventMonthKeys } from './monthCacheTime';

// How the month cache names things, and how app-side edits apply to its
// cached months — kept free of the store so they can be tested on their own.

// One calendar of one account (Zoom: its single synthetic "zoom" calendar;
// Outlook's default calendar has no id, so it's "default").
export const calendarSourceKey = (provider, accountId, calendarId) =>
  `${accountKey(provider, accountId)}:${calendarId ?? "default"}`;

export const eventSourceKey = (event) =>
  calendarSourceKey(
    event.provider,
    event.accountId || DEFAULT_ACCOUNT_ID,
    event.provider === "zoom" ? "zoom" : event.calendarId,
  );

export const belongsToAccount = (provider, accountId) => {
  const prefix = `${accountKey(provider, accountId)}:`;
  return (sourceKey) => sourceKey.startsWith(prefix);
};

// Stable provider identity — never title or time.
const eventIdentity = (event) =>
  `${event.provider}|${event.accountId || DEFAULT_ACCOUNT_ID}|${event.calendarId ?? ""}|${event.id}`;

// For monthCache.patch: an event added or changed in the app lands in its
// own calendar's cached months — every month it's on, and no longer any it
// was moved away from.
export const upsertEventPatch = (event) => {
  const sourceKey = eventSourceKey(event);
  const months = new Set(eventMonthKeys(event));
  const identity = eventIdentity(event);
  return (entry) => {
    if (entry.sourceKey !== sourceKey) return null;
    const others = entry.items.filter((item) => eventIdentity(item) !== identity);
    if (months.has(entry.month)) return [...others, event];
    return others.length === entry.items.length ? null : others;
  };
};

// Matches removeEventsFromStore: every copy of the event in that account.
export const removeEventsPatch = (events) => (entry) => {
  const items = entry.items.filter(
    (item) =>
      !events.some(
        (event) =>
          item.id === event.id &&
          (item.accountId || DEFAULT_ACCOUNT_ID) === (event.accountId || DEFAULT_ACCOUNT_ID),
      ),
  );
  return items.length === entry.items.length ? null : items;
};

// Accounts whose cached months must go, comparing two `accounts` slices:
// removed, newly unable to fetch until signed back in, or suddenly someone
// else (the default Google account follows Chrome's own sign-in). Returns
// [{ provider, id }].
export const departedAccounts = (before, after) =>
  PROVIDERS.flatMap((provider) =>
    (before?.[provider] || [])
      .filter((previous) => {
        const current = (after?.[provider] || []).find((account) => account.id === previous.id);
        const previousEmail = previous.profile?.email;
        const currentEmail = current?.profile?.email;
        return (
          !current ||
          (current.status === "needsReauth" && previous.status !== "needsReauth") ||
          (!!previousEmail && !!currentEmail && previousEmail !== currentEmail)
        );
      })
      .map((account) => ({ provider, id: account.id })),
  );
