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

const fetchOutlookEventsInRange = async (accessToken, range, top) => {
  const storedIds = await getStorageValue(
    OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
    null,
  );
  const calendarIds = storedIds && storedIds.length ? storedIds : [null];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchEventsForOutlookCalendar(accessToken, calendarId, range, top),
    ),
  );

  return results.flat();
};

const fetchOutlookEventsInRangeWithAuth = async (range, top) => {
  const { accessToken } = await getValidOutlookAccessToken().catch(() => ({
    accessToken: null,
  }));
  if (!accessToken) return null;

  try {
    return await fetchOutlookEventsInRange(accessToken, range, top);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshOutlookTokenDeduped().catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchOutlookEventsInRange(freshToken, range, top);
    } catch {
      return null;
    }
  }
};

const fetchTodayOutlookEventsWithAuth = () =>
  fetchOutlookEventsInRangeWithAuth(getTodayRange());
