/* exported fetchTodayEventsWithAuth */

const fetchTodayEventsForCalendar = async (accessToken, calendarId) => {
  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setHours(0, 0, 0, 0);
  const timeMax = new Date(now);
  timeMax.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
  });

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    const error = new Error(`Calendar request failed with ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  return (data.items || []).map((item) => ({ ...item, calendarId }));
};

const fetchTodayEvents = async (accessToken) => {
  const storedIds = await getStorageValue(ENABLED_CALENDAR_IDS_KEY, null);
  const calendarIds = storedIds && storedIds.length ? storedIds : ["primary"];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchTodayEventsForCalendar(accessToken, calendarId),
    ),
  );

  return results.flat();
};

// Mirrors the retry-on-401 behaviour used by the popup's fetchEvents so the
// badge keeps working even when the cached token has expired.
const fetchTodayEventsWithAuth = async () => {
  let accessToken = await getStoredToken();

  if (!accessToken) {
    accessToken = await getAuthToken({ interactive: false }).catch(() => null);
    if (accessToken) await setStoredToken(accessToken);
  }

  if (!accessToken) return null;

  try {
    return await fetchTodayEvents(accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    await removeCachedToken(accessToken);
    try {
      const freshToken = await getAuthToken({ interactive: false });
      await setStoredToken(freshToken);
      return await fetchTodayEvents(freshToken);
    } catch {
      return null;
    }
  }
};
