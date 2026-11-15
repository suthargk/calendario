import { accountKey, DEFAULT_ACCOUNT_ID, isAccountActive } from "../../store/selectors";

const WRITER_ROLES = ["owner", "writer"];

export const isWritableCalendar = (calendar) => WRITER_ROLES.includes(calendar.accessRole);

// Only calendars the user can add to, and only ones this app syncs — an
// event created on a hidden calendar would vanish from the list the moment
// the sheet closes. The fallback covers the list being missing (fetch
// failed): Google accepts "primary" as an alias for the account's own
// calendar id, while Graph's equivalent is a null id routed to /me/events.
const getWritableCalendars = (account) => {
  const writable = account.calendars.filter(
    (calendar) =>
      isWritableCalendar(calendar) &&
      (!account.enabledIds.length || account.enabledIds.includes(calendar.id)),
  );
  if (writable.length) return writable;
  return [
    account.provider === "outlook"
      ? { id: null, summary: "Calendar", primary: true }
      : { id: "primary", summary: "Google Calendar", primary: true },
  ];
};

// Every connected calendar account (Google and Outlook — Zoom has no
// calendars) as the sheet's calendar pickers read them:
//   { key, provider, accountId, email, name, picture,
//     allCalendars, enabledIds, writableCalendars }
// `allCalendars` includes read-only ones, shown (unselectable) under "Other
// calendars"; `writableCalendars` are the ones an event can be created on.
export const buildCalendarAccounts = (googleAccounts, outlookAccounts) =>
  [...googleAccounts, ...outlookAccounts].filter(isAccountActive).map((account) => ({
    key: accountKey(account.provider, account.id),
    provider: account.provider,
    accountId: account.id,
    email: account.profile?.email || "",
    name: account.profile?.name || "",
    picture: account.profile?.pictureDataUrl || account.profile?.picture || null,
    allCalendars: account.calendars,
    enabledIds: account.enabledIds,
    writableCalendars: getWritableCalendars(account),
  }));

export const findCalendarAccount = (accounts, provider, accountId) =>
  accounts.find(
    (account) =>
      account.provider === provider && account.accountId === (accountId || DEFAULT_ACCOUNT_ID),
  ) || null;

// Attachments on Google events are uploaded to Drive through Chrome's own
// identity API, which only ever signs in the default Google account — an
// added account has no Drive access to upload with.
export const supportsAttachments = ({ provider, accountId }) =>
  provider === "outlook" || (accountId || DEFAULT_ACCOUNT_ID) === DEFAULT_ACCOUNT_ID;

// Whether the edit sheet can change this event: a Google or Outlook event
// (Zoom meetings are read-only here) on a calendar the user can write to,
// that they organize — an invite's details belong to its organizer, unless
// Google's "guests can modify" is on. Special Google event types (birthdays,
// out of office, …) keep their own editors.
export const canEditEvent = (event, calendarAccounts) => {
  if (!event?.start || event.status === "cancelled") return false;
  if (event.provider !== "google" && event.provider !== "outlook") return false;
  if (event.eventType && event.eventType !== "default") return false;
  if (!event.organizer?.self && !event.guestsCanModify) return false;

  const account = findCalendarAccount(calendarAccounts, event.provider, event.accountId);
  if (!account) return false;
  const calendar = account.allCalendars.find(({ id }) => id === event.calendarId);
  return !calendar || isWritableCalendar(calendar);
};

export const getDefaultCalendarId = (calendars) =>
  (calendars.find((calendar) => calendar.primary) || calendars[0])?.id ?? null;

// The sheet opens on the last calendar the user picked, when it's still a
// real, selectable option (its account still connected, the calendar still
// writable); otherwise on the first connected account's primary calendar,
// so the form never opens with an unusable calendarId.
export const getDefaultCalendarState = (calendarAccounts, preferred) => {
  if (preferred) {
    const account = findCalendarAccount(
      calendarAccounts,
      preferred.provider,
      preferred.accountId || DEFAULT_ACCOUNT_ID,
    );
    if (account?.writableCalendars.some((calendar) => calendar.id === preferred.calendarId)) {
      return {
        provider: account.provider,
        accountId: account.accountId,
        calendarId: preferred.calendarId,
      };
    }
  }

  const account = calendarAccounts[0];
  if (!account) return { provider: "google", accountId: DEFAULT_ACCOUNT_ID, calendarId: null };
  return {
    provider: account.provider,
    accountId: account.accountId,
    calendarId: getDefaultCalendarId(account.writableCalendars),
  };
};
