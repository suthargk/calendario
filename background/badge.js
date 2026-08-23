/* exported refreshBadge */

const formatStartTime = (date, timeFormat) => {
  const minutes = date.getMinutes().toString().padStart(2, "0");

  if (timeFormat === "24") {
    const hours = date.getHours().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  const hours12 = date.getHours() % 12 || 12;
  return `${hours12}:${minutes}`;
};

// Computes both the badge text *and* the exact timestamp the badge next
// needs to change, so callers can schedule a precise alarm instead of
// relying solely on the 1-minute poll. Events are scoped to overlap "today"
// (rather than requiring event.start to be today) so multi-day events still
// register as ongoing on days after the one they started on.
const getBadgeState = (events, now = new Date(), timeFormat = "12") => {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const timedEvents = events
    .filter(
      (event) =>
        event.status !== "cancelled" &&
        event.start?.dateTime &&
        event.end?.dateTime,
    )
    .map((event) => ({
      start: new Date(event.start.dateTime),
      end: new Date(event.end.dateTime),
    }))
    .filter((event) => event.end > startOfToday && event.start < endOfToday)
    .sort((a, b) => a.start - b.start);

  const ongoing = timedEvents.find(
    (event) => now >= event.start && now < event.end,
  );
  if (ongoing) {
    return { text: "NOW", nextTransitionAt: ongoing.end.getTime() };
  }

  const upcoming = timedEvents.find((event) => event.start > now);
  if (upcoming) {
    return {
      text: formatStartTime(upcoming.start, timeFormat),
      nextTransitionAt: upcoming.start.getTime(),
    };
  }

  return { text: "", nextTransitionAt: null };
};

const setBadge = (text) => {
  chrome.action.setBadgeText({ text });
  if (!text) return;

  chrome.action.setBadgeBackgroundColor({ color: BADGE_BG_COLOR });
  // Only available on Chrome 110+; older versions keep their default (white).
  if (chrome.action.setBadgeTextColor) {
    chrome.action.setBadgeTextColor({ color: BADGE_TEXT_COLOR });
  }
};

// Chrome clamps how soon a one-off alarm can fire, but even the clamped
// delay is far shorter than waiting for the next full 1-minute poll tick.
const scheduleTransitionAlarm = (nextTransitionAt) => {
  chrome.alarms.clear(TRANSITION_ALARM_NAME);
  if (!nextTransitionAt) return;
  chrome.alarms.create(TRANSITION_ALARM_NAME, { when: nextTransitionAt + 500 });
};

const applyEventsToBadge = async (events) => {
  const timeFormat = await getStorageValue(TIME_FORMAT_KEY, "12");
  const { text, nextTransitionAt } = getBadgeState(
    events,
    new Date(),
    timeFormat,
  );
  setBadge(text);
  scheduleTransitionAlarm(nextTransitionAt);
};

// Tells an already-open popup that this tick just re-fetched from the
// Calendar APIs, so it can silently pull the same fresh data into its own
// Redux store instead of only ever refreshing on mount. This badge poll
// only covers *today* with a couple of trimmed fields (see
// fetchTodayEventsForCalendar/fetchTodayEventsForOutlookCalendar) — nowhere
// near the full event shape the popup's UI needs — so it can't just forward
// the events it fetched; the popup re-runs its own richer fetch instead.
// sendMessage rejects with "Could not establish connection" when no popup
// is listening, which is the normal case — swallow it same as
// notifyBackgroundOfEvents does for the reverse direction.
const notifyPopupOfPollTick = () => {
  try {
    chrome.runtime.sendMessage({ type: POLL_TICK_MESSAGE_TYPE }, () => {
      void chrome.runtime.lastError;
    });
  } catch {
    // No popup open — nothing to notify.
  }
};

const refreshBadge = async () => {
  try {
    // Google, Outlook, and Zoom are fetched independently — one provider
    // failing (e.g. signed out, token expired) shouldn't blank the badge if
    // another still has events today.
    const [googleEvents, outlookEvents, zoomEvents] = await Promise.all([
      fetchTodayEventsWithAuth().catch(() => null),
      fetchTodayOutlookEventsWithAuth().catch(() => null),
      fetchTodayZoomEventsWithAuth().catch(() => null),
    ]);

    const events = [
      ...(googleEvents || []),
      ...(outlookEvents || []),
      ...(zoomEvents || []),
    ];

    if (googleEvents || outlookEvents || zoomEvents) {
      await applyEventsToBadge(events);
    } else {
      setBadge("");
      chrome.alarms.clear(TRANSITION_ALARM_NAME);
    }

    notifyPopupOfPollTick();
  } catch (error) {
    console.error("Calendario: failed to refresh badge", error);
  }
};
