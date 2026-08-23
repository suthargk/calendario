/* exported fetchTodayOutlookEventsWithAuth */

const fetchTodayEventsForOutlookCalendar = async (accessToken, calendarId) => {
  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setHours(0, 0, 0, 0);
  const timeMax = new Date(now);
  timeMax.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    startDateTime: timeMin.toISOString(),
    endDateTime: timeMax.toISOString(),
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

const fetchTodayOutlookEvents = async (accessToken) => {
  const storedIds = await getStorageValue(
    OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
    null,
  );
  const calendarIds = storedIds && storedIds.length ? storedIds : [null];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchTodayEventsForOutlookCalendar(accessToken, calendarId),
    ),
  );

  return results.flat();
};

const fetchTodayOutlookEventsWithAuth = async () => {
  const { accessToken } = await getValidOutlookAccessToken().catch(() => ({
    accessToken: null,
  }));
  if (!accessToken) return null;

  try {
    return await fetchTodayOutlookEvents(accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshOutlookTokenDeduped().catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchTodayOutlookEvents(freshToken);
    } catch {
      return null;
    }
  }
};
