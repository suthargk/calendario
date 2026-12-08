/* exported fetchTodayOutlookEventsWithAuth, fetchOutlookEventsInRangeWithAuth */

const fetchEventsForOutlookCalendar = async (
  accessToken,
  calendarId,
  { timeMin, timeMax },
  top,
) => {
  const params = new URLSearchParams({
    startDateTime: timeMin.toISOString(),
    endDateTime: timeMax.toISOString(),
    // calendarView pages at 10 by default — only widened for the reminder scan.
    ...(top && { $top: String(top) }),
  });

  const url = calendarId
    ? `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/calendarView?${params.toString()}`
    : `https://graph.microsoft.com/v1.0/me/calendarView?${params.toString()}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.timezone="UTC"',
    },
  });

  if (!response.ok) {
    const error = new Error(
      `Outlook calendar request failed with ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  return (data.value || []).map((item) => ({
    id: item.id,
    provider: "outlook",
    summary: item.subject || "",
    isAllDay: !!item.isAllDay,
    htmlLink: item.webLink,
    // For the reminder's Join button (meetingLinkOf in notifications.js).
    joinUrl: item.onlineMeeting?.joinUrl || "",
    location: item.location?.displayName || "",
    description: item.bodyPreview || "",
    // Same shape as Google's reminders, so the notification code reads both
    // the same way. Graph has a single reminder per event.
    reminders: {
      useDefault: false,
      overrides: item.isReminderOn
        ? [{ method: "popup", minutes: item.reminderMinutesBeforeStart }]
        : [],
    },
    status: item.isCancelled ? "cancelled" : "confirmed",
    start: {
      dateTime: item.start.dateTime.endsWith("Z")
        ? item.start.dateTime
        : `${item.start.dateTime}Z`,
    },
    end: {
      dateTime: item.end.dateTime.endsWith("Z")
        ? item.end.dateTime
        : `${item.end.dateTime}Z`,
    },
  }));
};

const fetchOutlookEventsInRange = async (accountId, accessToken, range, top) => {
  const storedIds = await getStorageValue(
    scopedKey(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, accountId),
    null,
  );
  const calendarIds = storedIds && storedIds.length ? storedIds : [null];

  // A calendar that fails on its own is skipped; a 401 (or every calendar
  // failing) fails the account, as before.
  const results = await Promise.allSettled(
    calendarIds.map((calendarId) =>
      fetchEventsForOutlookCalendar(accessToken, calendarId, range, top),
    ),
  );
  const failed = results.filter((result) => result.status === "rejected");
  const unauthorized = failed.find((result) => result.reason?.status === 401);
  if (unauthorized) throw unauthorized.reason;
  if (failed.length && failed.length === results.length) throw failed[0].reason;

  return results
    .filter((result) => result.status === "fulfilled")
    .flatMap((result) => result.value)
    .map((event) => ({ ...event, accountId }));
};

const fetchOutlookAccountEventsInRange = async (accountId, range, top) => {
  const { accessToken } = await getValidOutlookAccessToken({ accountId }).catch(() => ({
    accessToken: null,
  }));
  if (!accessToken) return null;

  try {
    return await fetchOutlookEventsInRange(accountId, accessToken, range, top);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshOutlookTokenDeduped(accountId).catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchOutlookEventsInRange(accountId, freshToken, range, top);
    } catch {
      return null;
    }
  }
};

// Every connected Outlook account's events in `range`, or null when none of
// them could be fetched.
const fetchOutlookEventsInRangeWithAuth = async (range, top) => {
  const accountIds = await listConnectedAccountIds("outlook", OUTLOOK_ACCESS_TOKEN_KEY);
  const results = await Promise.all(
    accountIds.map((accountId) => fetchOutlookAccountEventsInRange(accountId, range, top)),
  );
  if (!results.length || results.every((result) => result === null)) return null;
  return results.flatMap((result) => result || []);
};

const fetchTodayOutlookEventsWithAuth = () =>
  fetchOutlookEventsInRangeWithAuth(getTodayRange());
