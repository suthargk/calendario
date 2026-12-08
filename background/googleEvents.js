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

const fetchEventsInRange = async (accountId, accessToken, range, options) => {
  const storedIds = await getStorageValue(scopedKey(ENABLED_CALENDAR_IDS_KEY, accountId), null);
  const calendarIds = storedIds && storedIds.length ? storedIds : ["primary"];

  // A calendar that fails on its own is skipped; a 401 (or every calendar
  // failing) fails the account, as before.
  const results = await Promise.allSettled(
    calendarIds.map((calendarId) =>
      fetchEventsForCalendar(accessToken, calendarId, range, options),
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

// Mirrors the retry-on-401 behaviour used by the popup's fetchEvents so the
// badge keeps working even when the cached token has expired. Null when the
// account couldn't be fetched at all.
const fetchAccountEventsInRange = async (accountId, range, options) => {
  let { accessToken } = await getValidGoogleAccessToken({ accountId });

  if (!accessToken && accountId === DEFAULT_ACCOUNT_ID) {
    accessToken = await getAuthToken({ interactive: false }).catch(() => null);
    if (accessToken) await setStoredToken(accessToken);
  }

  if (!accessToken) return null;

  try {
    return await fetchEventsInRange(accountId, accessToken, range, options);
  } catch (error) {
    if (error.status !== 401) return null;

    const { accessToken: freshToken } = await getValidGoogleAccessToken({
      accountId,
      forceRefresh: true,
    });
    if (!freshToken) return null;
    try {
      return await fetchEventsInRange(accountId, freshToken, range, options);
    } catch {
      return null;
    }
  }
};

// Every connected Google account's events in `range`, or null when none of
// them could be fetched.
const fetchEventsInRangeWithAuth = async (range, options) => {
  const accountIds = await listConnectedAccountIds("google", ACCESS_TOKEN_KEY);
  // The default account can be signed in to Chrome without its token
  // having been stored yet.
  if (!accountIds.includes(DEFAULT_ACCOUNT_ID)) accountIds.unshift(DEFAULT_ACCOUNT_ID);

  const results = await Promise.all(
    accountIds.map((accountId) => fetchAccountEventsInRange(accountId, range, options)),
  );
  if (results.every((result) => result === null)) return null;
  return results.flatMap((result) => result || []);
};

const fetchTodayEventsWithAuth = () => fetchEventsInRangeWithAuth(getTodayRange());
