/* exported syncReminders, checkDueReminders, openReminderEvent, handleReminderButton, snoozeReminder, ensureReminderSyncAlarm, dropRemindersForProvider, closeDueNotifications, handleReminderSettingsChange */

/**
 * Reminder notifications: shows a system notification when an event's
 * reminder (the "notify me N minutes before" set in the create-event sheet,
 * or later in Google/Outlook itself) comes due.
 *
 * Two independent pieces keep this reliable in an MV3 worker that gets
 * killed whenever it's idle:
 *  1. syncReminders() scans the next four weeks (the longest lead a reminder
 *     can have) every REMINDER_SYNC_PERIOD_MINUTES and whenever the popup
 *     reports fresh events, and stores the resulting reminders in
 *     chrome.storage.local — never in worker memory.
 *  2. checkDueReminders() shows whatever is due. It runs from a precise
 *     one-shot alarm set for the next reminder, and from the 1-minute badge
 *     alarm as a backstop (alarms are also how a sleeping laptop catches up).
 *
 * Only popup-style reminders are shown — email reminders are Google's to
 * send. An event on Google's "use default" gets its calendar's default
 * reminders (looked up per calendar); Graph already resolves that itself.
 */

const REMINDER_SYNC_PERIOD_MINUTES = 10;
// Longest lead a reminder can have (mirrors MAX_REMINDER_MINUTES in the app).
const REMINDER_LOOKAHEAD_MS = 28 * 24 * 60 * 60 * 1000;
// A reminder found this long after it was due is stale (e.g. the event was
// created 7 minutes before it starts with a 10-minute reminder) and is
// dropped rather than shown late — same as Google Calendar itself.
const REMINDER_LATE_GRACE_MS = 5 * 60 * 1000;
// How long after the event starts its card stays up if nobody dismisses it.
const REMINDER_CARD_LINGER_MS = 10 * 60 * 1000;
const REMINDER_RETAIN_MS = 60 * 60 * 1000;
const SNOOZE_MS = 5 * 60 * 1000;
const NOTIFICATION_ICON = "assets/extension_icons/calendario.png";

// Reads and writes of the pending/fired stores must not interleave (a sync
// landing while a check is mid-flight would resurrect a reminder just shown),
// so every one goes through this queue.
let reminderQueue = Promise.resolve();
const runExclusive = (task) => {
  const result = reminderQueue.then(task);
  reminderQueue = result.catch(() => {});
  return result;
};

// The two Settings > Reminder notifications values. Read fresh each time (not
// cached) — the worker is short-lived and the user can change them at any time.
const getReminderSettings = async () => {
  const [enabled, autoCloseSeconds] = await Promise.all([
    getStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, true),
    getStorageValue(REMINDER_AUTO_CLOSE_KEY, 0),
  ]);
  return {
    enabled: enabled !== false,
    autoCloseMs: Number(autoCloseSeconds) > 0 ? Number(autoCloseSeconds) * 1000 : 0,
  };
};

// Same hosts the app recognizes (src/store/services/meetingLinks.js).
const MEETING_URL_REGEX =
  /https:\/\/(?:meet\.google\.com\/[\w-]+|teams\.(?:microsoft\.com\/l\/meetup-join|live\.com\/meet)\/[^\s"'<>]+|(?:[\w-]+\.)?zoom\.us\/j\/[^\s"'<>]+)/i;

// The link a "Join" button opens: Meet's own field, a conference entry point,
// Outlook's online meeting, or a Meet/Teams/Zoom link pasted into the event.
const meetingLinkOf = (event) => {
  const video = (event.conferenceData?.entryPoints || []).find(
    (point) => point.entryPointType === "video",
  )?.uri;
  const pasted = [event.location, event.description]
    .map((text) => (typeof text === "string" ? text.match(MEETING_URL_REGEX)?.[0] : null))
    .find(Boolean);
  const link = event.hangoutLink || video || event.joinUrl || pasted || "";
  return link.startsWith("https://") ? link.replace(/&amp;/g, "&") : "";
};

const buildReminderEntries = (events, provider, now) =>
  events.flatMap((event) => {
    if (event.status === "cancelled" || event.isAllDay) return [];
    const startMs = Date.parse(event.start?.dateTime);
    if (Number.isNaN(startMs) || startMs <= now) return [];

    const seen = new Set();
    return (event.reminders?.overrides || [])
      .filter(
        (reminder) =>
          (reminder.method ?? "popup") === "popup" &&
          Number.isInteger(reminder.minutes) &&
          reminder.minutes >= 0,
      )
      .filter(({ minutes }) => !seen.has(minutes) && seen.add(minutes))
      .map(({ minutes }) => ({
        // Keep the key's tail as `:<eventId>:<startMs>:<minutes>` — openEvent.js
        // parses it back out.
        key: `${provider}:${event.calendarId || ""}:${event.id}:${startMs}:${minutes}`,
        provider,
        eventId: event.id,
        title: event.summary || "",
        link: event.htmlLink || "",
        joinUrl: meetingLinkOf(event),
        startMs,
        minutes,
        fireAt: startMs - minutes * 60000,
      }))
      .filter((entry) => entry.fireAt + REMINDER_LATE_GRACE_MS > now);
  });

const scheduleNextReminderAlarm = (pending, fired, now) => {
  const upcoming = pending
    .filter((entry) => !fired[entry.key] && entry.fireAt > now)
    .map((entry) => entry.fireAt);

  chrome.alarms.clear(REMINDER_FIRE_ALARM_NAME);
  if (!upcoming.length) return;
  chrome.alarms.create(REMINDER_FIRE_ALARM_NAME, {
    when: Math.min(...upcoming) + 250,
  });
};

const ensureReminderSyncAlarm = () => {
  chrome.alarms.get(REMINDER_SYNC_ALARM_NAME, (alarm) => {
    if (!alarm) {
      chrome.alarms.create(REMINDER_SYNC_ALARM_NAME, {
        periodInMinutes: REMINDER_SYNC_PERIOD_MINUTES,
      });
    }
  });
};

let syncInFlight = null;
let syncRequestedAgain = false;
// Set when reminders are switched back on: whatever came due while they were
// off must not pop up late, so the next scan marks it as already shown.
let skipAlreadyDueOnNextSync = false;

const runReminderSync = async () => {
  // Turned off in Settings: nothing to scan for (and no API calls to make).
  // Turning it back on triggers a scan — see handleReminderSettingsChange.
  if (!(await getReminderSettings()).enabled) return;

  const now = Date.now();
  const range = {
    timeMin: new Date(now),
    timeMax: new Date(now + REMINDER_LOOKAHEAD_MS),
  };

  // null means "couldn't fetch" (signed out or a transient failure) — that
  // provider's previously stored reminders are left alone rather than wiped.
  const [googleEvents, outlookEvents] = await Promise.all([
    fetchEventsInRangeWithAuth(range, {
      maxResults: 2500,
      resolveDefaultReminders: true,
    }).catch(() => null),
    fetchOutlookEventsInRangeWithAuth(range, 500).catch(() => null),
  ]);
  // Readable from the worker's DevTools console when a reminder is missing:
  // chrome.storage.local.get("reminder_debug").
  await chrome.storage.local.set({
    reminder_debug: {
      syncedAt: new Date(now).toISOString(),
      googleEvents: googleEvents ? googleEvents.length : null,
      outlookEvents: outlookEvents ? outlookEvents.length : null,
    },
  });
  if (!googleEvents && !outlookEvents) return;

  await runExclusive(async () => {
    const [stored, fired] = await Promise.all([
      getStorageValue(PENDING_REMINDERS_KEY, []),
      getStorageValue(FIRED_REMINDERS_KEY, {}),
    ]);

    const refreshed = [
      ...(googleEvents ? buildReminderEntries(googleEvents, "google", now) : []),
      ...(outlookEvents
        ? buildReminderEntries(outlookEvents, "outlook", now)
        : []),
    ];
    const kept = stored.filter(
      (entry) =>
        entry.snoozed ||
        (!googleEvents && entry.provider === "google") ||
        (!outlookEvents && entry.provider === "outlook"),
    );
    const pending = [...kept, ...refreshed];

    if (skipAlreadyDueOnNextSync) {
      skipAlreadyDueOnNextSync = false;
      pending.forEach((entry) => {
        if (entry.fireAt <= now) fired[entry.key] = entry.startMs;
      });
      await chrome.storage.local.set({ [FIRED_REMINDERS_KEY]: fired });
    }

    await chrome.storage.local.set({ [PENDING_REMINDERS_KEY]: pending });
    scheduleNextReminderAlarm(pending, fired, now);
  });

  await checkDueReminders();
};

// Concurrent callers (popup message + alarm + storage change) share one scan.
// A request that lands mid-scan can't just join it — that scan may already
// have fetched with the old state (e.g. before a sign-in finished) — so it
// queues exactly one follow-up scan instead.
const syncReminders = () => {
  if (syncInFlight) {
    syncRequestedAgain = true;
    return syncInFlight;
  }
  syncInFlight = runReminderSync()
    .catch((error) =>
      console.error("Calendario: failed to sync reminders", error),
    )
    .finally(() => {
      syncInFlight = null;
      if (syncRequestedAgain) {
        syncRequestedAgain = false;
        syncReminders();
      }
    });
  return syncInFlight;
};

const dropRemindersForProvider = (provider) =>
  runExclusive(async () => {
    const stored = await getStorageValue(PENDING_REMINDERS_KEY, []);
    await chrome.storage.local.set({
      [PENDING_REMINDERS_KEY]: stored.filter(
        (entry) => entry.provider !== provider,
      ),
    });
  });

const capitalize = (text, locale) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

const formatLead = (minutes, locale) => {
  const [value, unit] =
    minutes % 10080 === 0 && minutes > 0
      ? [minutes / 10080, "week"]
      : minutes % 1440 === 0 && minutes > 0
        ? [minutes / 1440, "day"]
        : minutes % 60 === 0 && minutes > 0
          ? [minutes / 60, "hour"]
          : [minutes, "minute"];
  // numeric:"auto" turns 0 into "this minute" / "now" in each language.
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    value,
    unit,
  );
};

const formatStart = (startMs, now, locale, timeFormat) => {
  const start = new Date(startMs);
  const isToday = start.toDateString() === new Date(now).toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(isToday ? {} : { weekday: "short", month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
    hour12: timeFormat !== "24",
  }).format(start);
};

const buildNotificationContent = async (entry, now) => {
  const storedLanguage = await getStorageValue(LANGUAGE_KEY, "en");
  const timeFormat = await getStorageValue(TIME_FORMAT_KEY, "12");

  let locale = storedLanguage;
  try {
    Intl.DateTimeFormat.supportedLocalesOf(locale);
  } catch {
    locale = "en";
  }

  return {
    title: entry.title || "Calendario",
    labels: reminderLabels(storedLanguage),
    message: `${capitalize(formatLead(entry.minutes, locale), locale)} · ${formatStart(entry.startMs, now, locale, timeFormat)}`,
  };
};

const checkDueReminders = () =>
  runExclusive(async () => {
    const now = Date.now();
    const [pending, fired] = await Promise.all([
      getStorageValue(PENDING_REMINDERS_KEY, []),
      getStorageValue(FIRED_REMINDERS_KEY, {}),
    ]);

    const due = pending.filter(
      (entry) =>
        !fired[entry.key] &&
        entry.fireAt <= now &&
        now - entry.fireAt <= REMINDER_LATE_GRACE_MS &&
        // A snoozed reminder may come back after the meeting has started.
        (entry.snoozed || now < entry.startMs),
    );

    const { enabled, autoCloseMs } = await getReminderSettings();

    // Marked fired *before* showing: a reminder that fails to display is
    // better lost than repeated every minute.
    due.forEach((entry) => {
      fired[entry.key] = entry.startMs;
    });
    Object.keys(fired).forEach((key) => {
      if (fired[key] < now - REMINDER_RETAIN_MS) delete fired[key];
    });
    const remaining = pending.filter(
      (entry) => entry.startMs > now - REMINDER_RETAIN_MS,
    );

    await chrome.storage.local.set({
      [FIRED_REMINDERS_KEY]: fired,
      [PENDING_REMINDERS_KEY]: remaining,
    });
    scheduleNextReminderAlarm(remaining, fired, now);

    // Turned off in Settings: the reminders are still marked fired above, so
    // switching it back on later doesn't replay ones that came due meanwhile.
    if (!enabled) return;

    // One chime however many reminders came due together. Not awaited: a slow
    // or failed sound must never hold up the notifications themselves.
    if (due.length) {
      playReminderSound().catch((error) =>
        console.error("Calendario: failed to play reminder sound", error),
      );
    }

    for (const entry of due) {
      let content;
      try {
        content = await buildNotificationContent(entry, now);
        await publishReminderCard(entry, content, autoCloseMs);
      } catch (error) {
        console.error("Calendario: failed to publish reminder card", error);
      }
      try {
        const { title, message, labels } = content;
        await chrome.notifications.create(entry.key, {
          type: "basic",
          iconUrl: NOTIFICATION_ICON,
          title,
          message,
          buttons: reminderActions(entry).map((action) => ({ title: labels[action] })),
          priority: 2,
          requireInteraction: true,
          // The chime above is the sound; without this some systems would
          // also play their own notification sound on top of it.
          silent: true,
        });
        await scheduleNotificationClose(entry.key, autoCloseMs);
      } catch (error) {
        console.error("Calendario: failed to show reminder", error);
      }
    }
  });

// System notifications are sticky (requireInteraction), so honoring the
// auto-close setting means clearing them ourselves. Both a timer and an alarm
// are used: the timer is exact but dies with an idle worker, the alarm
// survives it but Chrome won't fire one sooner than about 30 seconds.
const scheduleNotificationClose = async (notificationId, autoCloseMs) => {
  if (!autoCloseMs) return;
  const closes = await getStorageValue(NOTIFICATION_CLOSES_KEY, {});
  closes[notificationId] = Date.now() + autoCloseMs;
  await chrome.storage.local.set({ [NOTIFICATION_CLOSES_KEY]: closes });
  chrome.alarms.create(REMINDER_CLOSE_ALARM_NAME, {
    when: Math.min(...Object.values(closes)),
  });
  setTimeout(closeDueNotifications, autoCloseMs + 50);
};

// Cards remove themselves from the page when they expire, but their storage
// entry would otherwise linger until the next reminder is published.
const pruneExpiredReminderCards = async () => {
  const cards = await getStorageValue(REMINDER_CARDS_KEY, {});
  const now = Date.now();
  const live = Object.fromEntries(
    Object.entries(cards).filter(([, card]) => card.expiresAt > now),
  );
  if (Object.keys(live).length !== Object.keys(cards).length) {
    await chrome.storage.local.set({ [REMINDER_CARDS_KEY]: live });
  }
};

const closeDueNotifications = async () => {
  const closes = await getStorageValue(NOTIFICATION_CLOSES_KEY, {});
  const now = Date.now();
  Object.keys(closes).forEach((id) => {
    if (closes[id] <= now + 250) {
      chrome.notifications.clear(id);
      delete closes[id];
    }
  });
  await chrome.storage.local.set({ [NOTIFICATION_CLOSES_KEY]: closes });
  await pruneExpiredReminderCards();

  const remaining = Object.values(closes);
  if (remaining.length) {
    chrome.alarms.create(REMINDER_CLOSE_ALARM_NAME, { when: Math.min(...remaining) });
  } else {
    chrome.alarms.clear(REMINDER_CLOSE_ALARM_NAME);
  }
};

// Switching reminders off takes effect at once: whatever is on screen goes
// away and nothing further is scheduled. Switching them on rescans.
const handleReminderSettingsChange = async (changes) => {
  if (!(REMINDER_NOTIFICATIONS_ENABLED_KEY in changes)) return;

  if (changes[REMINDER_NOTIFICATIONS_ENABLED_KEY].newValue === false) {
    chrome.alarms.clear(REMINDER_FIRE_ALARM_NAME);
    chrome.alarms.clear(REMINDER_CLOSE_ALARM_NAME);
    // Cuts off a chime that is still ringing.
    chrome.offscreen?.closeDocument().catch(() => {});
    chrome.notifications.getAll((all) =>
      Object.keys(all || {}).forEach((id) => chrome.notifications.clear(id)),
    );
    await runExclusive(() =>
      chrome.storage.local.set({
        [PENDING_REMINDERS_KEY]: [],
        [REMINDER_CARDS_KEY]: {},
        [NOTIFICATION_CLOSES_KEY]: {},
      }),
    );
  } else {
    skipAlreadyDueOnNextSync = true;
    syncReminders();
  }
};

// The system notification alone is easy to miss (or blocked by the OS), so a
// due reminder is also published to storage, where the page content script
// (content-script/reminderCards.js) turns it into a card in every open tab
// and any tab opened before the event starts. Whoever dismisses it removes it.
const publishReminderCard = async (entry, { title, message, labels }, autoCloseMs) => {
  const cards = await getStorageValue(REMINDER_CARDS_KEY, {});
  const now = Date.now();
  Object.keys(cards).forEach((key) => {
    if (cards[key].expiresAt < now) delete cards[key];
  });
  cards[entry.key] = {
    title,
    message,
    link: entry.link,
    joinUrl: entry.joinUrl || "",
    labels,
    eventId: entry.eventId,
    startMs: entry.startMs,
    // Auto-close (Settings) if set; otherwise the card stays until dismissed
    // or a few minutes after the event starts.
    expiresAt: autoCloseMs
      ? Date.now() + autoCloseMs
      : entry.startMs + REMINDER_CARD_LINGER_MS,
  };
  await chrome.storage.local.set({ [REMINDER_CARDS_KEY]: cards });
};

// Clicking a system notification opens the event in Calendario, or — if that
// can't be opened — in Google Calendar / Outlook on the web.
const openReminderEvent = (notificationId) => {
  chrome.notifications.clear(notificationId);
  const target = parseReminderKey(notificationId);

  const openLinkFallback = async () => {
    const pending = await getStorageValue(PENDING_REMINDERS_KEY, []);
    const entry = pending.find((item) => item.key === notificationId);
    if (entry?.link?.startsWith("https://")) {
      chrome.tabs.create({ url: entry.link });
    }
  };

  if (!target) {
    openLinkFallback();
    return;
  }
  // A notification has no tab of its own, so the panel/popup opens in the
  // window the user last focused. The open mode is read fresh here: this
  // path is async anyway, and a just-woken worker's in-memory copy of it
  // may not have loaded yet.
  Promise.all([
    chrome.windows.getLastFocused().catch(() => null),
    getStorageValue(OPEN_MODE_KEY, DEFAULT_OPEN_MODE),
  ])
    .then(([focused, openMode]) =>
      openEventInApp({ ...target, openMode, windowId: focused?.id }),
    )
    .then((opened) => {
      if (!opened) openLinkFallback();
    });
};

// A notification's buttons, in order: Join when the event has a meeting
// link, then Snooze. Chrome reports a click by index, so both sides read it
// from here.
const reminderActions = (entry) => [entry.joinUrl ? "join" : null, "snooze"].filter(Boolean);

// Brings the reminder back in five minutes, as a reminder of its own (same
// event, so the key keeps the event id/start tail openEvent.js reads).
const snoozeReminder = (key) =>
  runExclusive(async () => {
    chrome.notifications.clear(key);
    const [pending, fired, cards] = await Promise.all([
      getStorageValue(PENDING_REMINDERS_KEY, []),
      getStorageValue(FIRED_REMINDERS_KEY, {}),
      getStorageValue(REMINDER_CARDS_KEY, {}),
    ]);
    const entry = pending.find((item) => item.key === key);
    delete cards[key];
    if (!entry) {
      await chrome.storage.local.set({ [REMINDER_CARDS_KEY]: cards });
      return;
    }
    const now = Date.now();
    const fireAt = now + SNOOZE_MS;
    const snoozed = {
      ...entry,
      key: `snooze${fireAt}:${entry.key.replace(/^snooze\d+:/, "")}`,
      snoozed: true,
      fireAt,
      minutes: Math.round((entry.startMs - fireAt) / 60000),
    };
    const next = [...pending, snoozed];
    await chrome.storage.local.set({
      [PENDING_REMINDERS_KEY]: next,
      [REMINDER_CARDS_KEY]: cards,
    });
    scheduleNextReminderAlarm(next, fired, now);
  });

const joinReminderMeeting = async (key) => {
  chrome.notifications.clear(key);
  const [pending, cards] = await Promise.all([
    getStorageValue(PENDING_REMINDERS_KEY, []),
    getStorageValue(REMINDER_CARDS_KEY, {}),
  ]);
  const entry = pending.find((item) => item.key === key);
  if (entry?.joinUrl) chrome.tabs.create({ url: entry.joinUrl });
  if (cards[key]) {
    delete cards[key];
    await chrome.storage.local.set({ [REMINDER_CARDS_KEY]: cards });
  }
};

const handleReminderButton = async (notificationId, buttonIndex) => {
  const pending = await getStorageValue(PENDING_REMINDERS_KEY, []);
  const entry = pending.find((item) => item.key === notificationId);
  const action = entry ? reminderActions(entry)[buttonIndex] : null;
  if (action === "join") await joinReminderMeeting(notificationId);
  else if (action === "snooze") await snoozeReminder(notificationId);
  else chrome.notifications.clear(notificationId);
};
