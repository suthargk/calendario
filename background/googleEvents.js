/* exported fetchTodayEventsWithAuth, fetchEventsInRangeWithAuth, getTodayRange */

const getTodayRange = () => {
  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setHours(0, 0, 0, 0);
  const timeMax = new Date(now);
  timeMax.setHours(23, 59, 59, 999);
  return { timeMin, timeMax };
};

// An event left on "use default" carries no lead time of its own — that
// lives on the calendar (Google's is usually a 10-minute popup). Only the
// reminder scan needs the resolved value; any failure just leaves the event
// unresolved, so it is skipped rather than failing the whole scan.
const fetchCalendarDefaultReminders = async (accessToken, calendarId) => {
  try {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/users/me/calendarList/${encodeURIComponent(calendarId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data.defaultReminders || [];
  } catch {
    return null;
  }
};

// `maxResults` / `resolveDefaultReminders` are only passed for the reminder
// scan, which looks weeks ahead — the badge's one-day window stays on the
// API's default page size and doesn't need reminders at all.
const fetchEventsForCalendar = async (
  accessToken,
  calendarId,
  { timeMin, timeMax },
  { maxResults, resolveDefaultReminders } = {},
) => {
  const params = new URLSearchParams({
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    ...(maxResults && { maxResults: String(maxResults) }),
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
  const items = (data.items || []).map((item) => ({ ...item, calendarId }));

  if (!resolveDefaultReminders || !items.some((i) => i.reminders?.useDefault)) {
    return items;
  }
  const defaults = await fetchCalendarDefaultReminders(accessToken, calendarId);
  if (!defaults) return items;
  return items.map((item) =>
    item.reminders?.useDefault
      ? { ...item, reminders: { useDefault: false, overrides: defaults } }
      : item,
  );
};

const fetchEventsInRange = async (accessToken, range, options) => {
  const storedIds = await getStorageValue(ENABLED_CALENDAR_IDS_KEY, null);
  const calendarIds = storedIds && storedIds.length ? storedIds : ["primary"];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchEventsForCalendar(accessToken, calendarId, range, options),
    ),
  );

  return results.flat();
};

// Mirrors the retry-on-401 behaviour used by the popup's fetchEvents so the
// badge keeps working even when the cached token has expired.
const fetchEventsInRangeWithAuth = async (range, options) => {
  let accessToken = await getStoredToken();

  if (!accessToken) {
    accessToken = await getAuthToken({ interactive: false }).catch(() => null);
    if (accessToken) await setStoredToken(accessToken);
  }

  if (!accessToken) return null;

  try {
    return await fetchEventsInRange(accessToken, range, options);
  } catch (error) {
    if (error.status !== 401) return null;

    await removeCachedToken(accessToken);
    try {
      const freshToken = await getAuthToken({ interactive: false });
      await setStoredToken(freshToken);
      return await fetchEventsInRange(freshToken, range, options);
    } catch {
      return null;
    }
  }
};

const fetchTodayEventsWithAuth = () => fetchEventsInRangeWithAuth(getTodayRange());
