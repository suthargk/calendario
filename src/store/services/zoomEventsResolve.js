import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, refreshAuthAndRetry } from "./accountAuth";
import { normalizeZoomInvitees, normalizeZoomMeeting, normalizeZoomOccurrence } from "./zoomEventNormalize";
import { fetchZoomMeetingDetail, mapWithConcurrencyLimit, ZOOM_MEETING_DETAIL_CONCURRENCY } from "./zoomMeetingDetail";
import { getZoomUserId, isUnauthorizedError, ZOOM_API_BASE } from "./zoomHelpers";

// Deliberately NOT passing `from`/`to` here, even though the endpoint
// accepts them: they appear to filter based on a recurring meeting's own
// stored (original/creation) start_time rather than whether the *series*
// has an occurrence in that window — a weekly meeting created outside the
// requested range disappeared from the response entirely, before ever
// reaching the per-meeting occurrence expansion below that would otherwise
// have surfaced its in-range occurrences. `type=upcoming` alone (capped at
// Zoom's own 6 months out) is what actually gets every active series back;
// the real [timeMin, timeMax] narrowing happens after occurrence expansion,
// in resolveZoomEventsInWindow's final filter.
const fetchZoomMeetingsInWindow = async ({ signal, accountId }) => {
  const meetings = [];
  let nextPageToken = "";
  const userId = getZoomUserId(accountId);

  do {
    const request = () =>
      axios.get(
        `${ZOOM_API_BASE}/users/${encodeURIComponent(userId)}/meetings`,
        {
          headers: getAuthHeaders("zoom", accountId),
          params: {
            type: "scheduled",
            page_size: 300,
            ...(nextPageToken ? { next_page_token: nextPageToken } : {}),
          },
          signal,
        },
      );

    let res;
    try {
      res = await request();
    } catch (error) {
      if (!isUnauthorizedError(error)) throw error;
      res = await refreshAuthAndRetry("zoom", accountId, request);
    }

    meetings.push(...(res.data.meetings || []));
    nextPageToken = res.data.next_page_token || "";
  } while (nextPageToken);

  return meetings;
};

// Single events (type 2) and every occurrence of each recurring (type 8)
// series, all resolved to their real dates and filtered to the precise
// [timeMin, timeMax] instant. Nothing upstream (List Meetings' own type
// scoping) is trusted to have already narrowed by date — see the comment on
// fetchZoomMeetingsInWindow — so this is the one and only real cut.
export const resolveZoomEventsInWindow = async ({ timeMin, timeMax, signal, accountId = DEFAULT_ACCOUNT_ID }) => {
  const meetings = await fetchZoomMeetingsInWindow({ signal, accountId });

  const relevantMeetings = meetings.filter(
    (meeting) => meeting.type !== 3 && meeting.start_time,
  );

  const details = await mapWithConcurrencyLimit(
    relevantMeetings,
    ZOOM_MEETING_DETAIL_CONCURRENCY,
    (meeting) => fetchZoomMeetingDetail(meeting, signal, accountId),
  );

  const events = relevantMeetings.flatMap((meeting, index) => {
    const detail = details[index];
    const attendees = normalizeZoomInvitees(detail.settings?.meeting_invitees, accountId);

    if (meeting.type === 8) {
      // A type-8 master's own `start_time` is not a trustworthy date (it can
      // be an arbitrary placeholder, not the next/any real occurrence) — so
      // unlike normalizeZoomMeeting, there's no safe fallback to build a
      // single event from when Get Meeting doesn't return `occurrences` (a
      // failed/rate-limited detail call, or a meeting Zoom genuinely doesn't
      // have occurrence data for). Fabricating one from start_time
      // previously showed up as a real event dated far in the future/past,
      // silently disappearing once filtered against [timeMin, timeMax] —
      // dropping the series here instead is more honest than a wrong date.
      if (!detail.occurrences?.length) return [];

      return detail.occurrences.map((occurrence) =>
        normalizeZoomOccurrence(meeting, occurrence, attendees, accountId),
      );
    }

    return [normalizeZoomMeeting(meeting, attendees, accountId)];
  });

  return events.filter((event) => {
    const start = new Date(event.start.dateTime);
    return (
      (!timeMin || start >= new Date(timeMin)) &&
      (!timeMax || start <= new Date(timeMax))
    );
  });
};
