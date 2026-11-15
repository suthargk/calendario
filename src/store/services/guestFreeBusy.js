import axios from "axios";

import { getAuthHeaders, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { withRateLimitRetry } from "./serviceHelpers";

// When guests are busy, asked through the account the event is being made in:
// Google's freeBusy, or Graph's getSchedule for Outlook. Only busy times come
// back, never what the meetings are, and only for people whose calendars
// share that with this account (same organization, or shared publicly).
//
// Resolves [{ email, busy: [{ startMs, endMs }], available }], where
// `available` is false when that person's calendar can't be read.

const MAX_GUESTS = 20;

const withAuth = async (provider, accountId, request) => {
  try {
    return await withRateLimitRetry(request);
  } catch (error) {
    if (isUnauthorizedError(error)) return refreshAuthAndRetry(provider, accountId, request);
    throw error;
  }
};

export const parseGoogleFreeBusy = (data, emails) =>
  emails.map((email) => {
    const entry = data?.calendars?.[email] || data?.calendars?.[email.toLowerCase()];
    const available = Boolean(entry) && !(entry.errors || []).length;
    return {
      email,
      available,
      busy: available ? (entry.busy || []).map(({ start, end }) => ({ startMs: Date.parse(start), endMs: Date.parse(end) })) : [],
    };
  });

const graphTime = ({ dateTime }) => Date.parse(/Z$|[+-]\d\d:\d\d$/.test(dateTime) ? dateTime : `${dateTime}Z`);

export const parseGraphSchedule = (data, emails) =>
  emails.map((email) => {
    const entry = (data?.value || []).find((item) => item.scheduleId?.toLowerCase() === email.toLowerCase());
    const available = Boolean(entry) && !entry.error;
    return {
      email,
      available,
      busy: available
        ? (entry.scheduleItems || [])
            .filter((item) => item.status !== "free")
            .map((item) => ({ startMs: graphTime(item.start), endMs: graphTime(item.end) }))
        : [],
    };
  });

export const fetchGuestBusy = async ({ provider, accountId, emails, timeMin, timeMax }) => {
  const list = [...new Set(emails.map((email) => email.trim()).filter(Boolean))].slice(0, MAX_GUESTS);
  if (!list.length) return [];

  if (provider === "outlook") {
    const response = await withAuth("outlook", accountId, () =>
      axios.post(
        "https://graph.microsoft.com/v1.0/me/calendar/getSchedule",
        {
          schedules: list,
          startTime: { dateTime: new Date(timeMin).toISOString().replace("Z", ""), timeZone: "UTC" },
          endTime: { dateTime: new Date(timeMax).toISOString().replace("Z", ""), timeZone: "UTC" },
          availabilityViewInterval: 15,
        },
        { headers: { ...getAuthHeaders("outlook", accountId), Prefer: 'outlook.timezone="UTC"' } },
      ),
    );
    return parseGraphSchedule(response.data, list);
  }

  const response = await withAuth("google", accountId, () =>
    axios.post(
      "https://www.googleapis.com/calendar/v3/freeBusy",
      {
        timeMin: new Date(timeMin).toISOString(),
        timeMax: new Date(timeMax).toISOString(),
        items: list.map((id) => ({ id })),
      },
      { headers: getAuthHeaders("google", accountId) },
    ),
  );
  return parseGoogleFreeBusy(response.data, list);
};
