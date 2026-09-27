/* exported fetchTodayZoomEventsWithAuth */

// Deliberately NOT passing `from`/`to`, even though the endpoint accepts
// them — see the matching comment on fetchZoomMeetingsInWindow in
// src/store/services/zoom.js: they appear to filter on a recurring
// meeting's own stored (original/creation) start_time rather than whether
// the series has an occurrence in the window, which made a recurring
// meeting disappear from the response entirely. `type=upcoming` alone is
// what actually gets every active series back; "is it today" is still
// decided by the local-time filter below.
// Only fixed-time meetings (type 2 "scheduled" and type 8 "recurring with
// fixed time") carry a usable start_time; type 3 ("recurring, no fixed
// time") is skipped since it has nothing to badge. Note this worker (unlike
// the popup's zoom.js) doesn't expand a type-8 meeting's occurrences via Get
// Meeting — it just reads the master's own start_time, so a recurring
// meeting only badges correctly on whatever single date Zoom reports there,
// not on every day it actually recurs.
const fetchTodayZoomEvents = async (accountId, accessToken) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    type: "scheduled",
    page_size: "100",
  });

  // Mirrors ZOOM_USER_ID_KEY in src/store/services/zoom.js — written there
  // once fetchAccountProfile resolves. This worker has no Redux store of
  // its own to read the signed-in user's id from, so it's read back out of
  // chrome.storage instead; falls back to the `me` convenience value for
  // the brief window between a fresh sign-in and that profile fetch landing.
  const zoomUserId =
    (await getStorageValue(scopedKey(ZOOM_USER_ID_KEY, accountId), null)) || "me";

  const response = await fetch(
    `https://api.zoom.us/v2/users/${encodeURIComponent(zoomUserId)}/meetings?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    const error = new Error(
      `Zoom meetings request failed with ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();

  return (data.meetings || [])
    .filter((meeting) => meeting.type !== 3 && meeting.start_time)
    .map((meeting) => {
      const start = new Date(meeting.start_time);
      const end = new Date(start.getTime() + (meeting.duration || 0) * 60000);
      return {
        status: "confirmed",
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      };
    })
    .filter(
      (event) =>
        new Date(event.end.dateTime) > startOfToday &&
        new Date(event.start.dateTime) < endOfToday,
    );
};

const fetchTodayZoomAccountEvents = async (accountId) => {
  const { accessToken } = await getValidZoomAccessToken({ accountId }).catch(() => ({
    accessToken: null,
  }));
  if (!accessToken) return null;

  try {
    return await fetchTodayZoomEvents(accountId, accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshZoomTokenDeduped(accountId).catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchTodayZoomEvents(accountId, freshToken);
    } catch {
      return null;
    }
  }
};

// Every connected Zoom account's meetings today, or null when none of them
// could be fetched.
const fetchTodayZoomEventsWithAuth = async () => {
  const accountIds = await listConnectedAccountIds("zoom", ZOOM_ACCESS_TOKEN_KEY);
  const results = await Promise.all(accountIds.map(fetchTodayZoomAccountEvents));
  if (!results.length || results.every((result) => result === null)) return null;
  return results.flatMap((result) => result || []);
};
