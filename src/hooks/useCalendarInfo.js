import { useEffect } from "react";
import { useSelector } from "react-redux";
import { fetchCalendarList } from "../store/services";
import { fetchOutlookCalendarList } from "../store/services/outlook";

// Many consumers of this hook can mount in the same render (one per event
// card) before the list has loaded; share a single in-flight fetch per
// provider instead of firing one request per consumer.
const inflightFetch = { google: null, outlook: null };

// Looks up the display name/color for a specific calendar. The calendar
// list is normally only fetched when visiting the Connected Calendars
// settings screen, so it's often empty here — fetch it lazily rather than
// showing a permanently blank calendar name. Shared by both the title block
// and the footer so they don't each trigger their own fetch.
const useCalendarInfo = (calendarId, provider) => {
  // Zoom has no calendar list of its own (a meeting belongs directly to the
  // signed-in user, not to one of several calendars) — falling through to
  // the Google branch below would misattribute a Zoom meeting to whichever
  // Google calendar happens to be primary, so it's handled separately and
  // never triggers a fetch.
  const { calendarList, isLoaded } = useSelector((state) => {
    if (provider === "zoom") return { calendarList: [], isLoaded: true };
    const slice = provider === "outlook" ? state.outlookCalendars : state.calendars;
    return { calendarList: slice.list, isLoaded: slice.list.length > 0 };
  });

  useEffect(() => {
    if (provider === "zoom" || isLoaded) return;
    const key = provider === "outlook" ? "outlook" : "google";
    if (!inflightFetch[key]) {
      const fetchList =
        key === "outlook" ? fetchOutlookCalendarList : fetchCalendarList;
      inflightFetch[key] = fetchList()
        .catch(() => {})
        .finally(() => {
          inflightFetch[key] = null;
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, isLoaded]);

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
