import { useEffect } from "react";
import { useSelector } from "react-redux";
import { fetchCalendarList } from "../store/services";
import { fetchOutlookCalendarList } from "../store/services/outlook";
import { accountKey, DEFAULT_ACCOUNT_ID, selectAccount } from "../store/selectors";

// Many consumers of this hook can mount in the same render (one per event
// card) before the list has loaded; share a single in-flight fetch per
// account instead of firing one request per consumer.
const inflightFetch = new Map();

const EMPTY = [];

// Looks up the display name/color for a specific calendar of one connected
// account. The calendar list is normally loaded when the account connects,
// but may be missing (e.g. that fetch failed) — fetch it lazily rather than
// showing a permanently blank calendar name. Shared by both the title block
// and the footer so they don't each trigger their own fetch.
const useCalendarInfo = (calendarId, provider, accountId = DEFAULT_ACCOUNT_ID) => {
  // Zoom has no calendar list of its own (a meeting belongs directly to the
  // signed-in user, not to one of several calendars) — falling through to
  // the Google branch below would misattribute a Zoom meeting to whichever
  // Google calendar happens to be primary, so it's handled separately and
  // never triggers a fetch.
  const calendarProvider = provider === "outlook" ? "outlook" : "google";
  const id = accountId || DEFAULT_ACCOUNT_ID;
  const calendarList = useSelector((state) =>
    provider === "zoom"
      ? EMPTY
      : selectAccount(state, calendarProvider, id)?.calendars || EMPTY,
  );
  const hasAccount = useSelector(
    (state) => provider !== "zoom" && !!selectAccount(state, calendarProvider, id),
  );
  const isLoaded = calendarList.length > 0;

  useEffect(() => {
    if (provider === "zoom" || isLoaded || !hasAccount) return;
    const key = accountKey(calendarProvider, id);
    if (!inflightFetch.has(key)) {
      const fetchList =
        calendarProvider === "outlook" ? fetchOutlookCalendarList : fetchCalendarList;
      inflightFetch.set(
        key,
        fetchList(id)
          .catch(() => {})
          .finally(() => inflightFetch.delete(key)),
      );
    }
  }, [provider, calendarProvider, id, isLoaded, hasAccount]);

  // `calendarId` is often a provider sentinel ("primary" for Google, null
  // for Outlook's default calendar) rather than the real id the list uses,
  // so fall back to whichever calendar is flagged primary.
  return (
    calendarList.find((cal) => cal.id === calendarId) ||
    calendarList.find((cal) => cal.primary) ||
    null
  );
};

// A default calendar often has no real display name: Google's primary
// calendar `summary` is just the account's own email address, and Outlook's
// default calendar is literally named "Calendar". Show the existing
// "Primary Calendar" label in either case instead of the raw email or that
// generic placeholder. If the calendar actually has a real name (including
// a renamed primary calendar), show that as-is rather than overriding it.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const getCalendarDisplayName = (calendar, t) => {
  const summary = calendar.summary || "";
  const isEmail = EMAIL_PATTERN.test(summary);
  const isGenericPrimaryName =
    calendar.primary && summary.trim().toLowerCase() === "calendar";

  return isEmail || isGenericPrimaryName ? t("primaryCalendar") : summary;
};

export default useCalendarInfo;
