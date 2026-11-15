import dayjs from "dayjs";

import store from "../../../store/reducers";
import { selectAllTasks } from "../../../store/selectors";
import { fetchEventsInRange, searchEventItems } from "../../../store/services";
import { dropCrossAccountDuplicates } from "../../../utils/crossAccountDuplicates";
import { isBusy } from "./askAnswers";
import { chooseEvents, chooseTasks, eventEnd, eventKey, eventStart, rankEvents, rankTasks, targetWindow } from "./askMatch";

// Loading the events a target could mean. Nothing here goes to the AI: the
// events are fetched from Google / Outlook / Zoom and ranked on the device.

const loaded = new Map();

// Events between `from` and `to` (dayjs), every connected account, cached
// for the life of one Ask session (clearEventCache when it closes).
export const loadEvents = (from, to) => {
  const key = `${from.valueOf()}:${to.valueOf()}`;
  if (!loaded.has(key)) {
    loaded.set(
      key,
      fetchEventsInRange({ timeMin: from.toISOString(), timeMax: to.toISOString() })
        .then((items) => dropCrossAccountDuplicates(items || []))
        .catch((error) => {
          loaded.delete(key);
          throw error;
        }),
    );
  }
  return loaded.get(key);
};

export const clearEventCache = () => loaded.clear();

// One day's events, kept to that day.
export const loadDay = async (date) => {
  const from = dayjs(date).startOf("day");
  const to = dayjs(date).endOf("day");
  return (await loadEvents(from, to)).filter((event) => eventStart(event).isBefore(to) && eventEnd(event).isAfter(from));
};

// { mode, items, capped?, more?, nearby? } — see chooseEvents. `context`
// holds what "pinned" / "selection" / "previous" refer to.
export const findEvents = async (target, { pinned = null, selection = [], previous = [], now = dayjs() } = {}) => {
  if (target.kind === "pinned") {
    return pinned ? { mode: "single", items: [pinned] } : { mode: "none", items: [] };
  }
  if (target.kind === "selection" || target.kind === "previous") {
    const items = target.kind === "selection" ? selection : previous;
    if (!items.length) return { mode: "none", items: [] };
    return items.length === 1 ? { mode: "single", items } : { mode: "all", items };
  }

  const window = targetWindow(target, now);
  let events;
  if (window) {
    // Kept to the window here too: what a provider returns for a range can
    // reach past it (all-day spans, series expansions), and "clear my
    // Friday" must never touch Thursday.
    events = (await loadEvents(window.from, window.to)).filter(
      (event) => eventStart(event).isBefore(window.to) && eventEnd(event).isAfter(window.from),
    );
  } else if (target.words) {
    events = dropCrossAccountDuplicates((await searchEventItems({ query: target.words })) || []);
  } else {
    events = await loadEvents(dayjs(now).startOf("day"), dayjs(now).add(30, "day").endOf("day"));
  }

  const choice = chooseEvents(rankEvents(events, target, now), target.which, now);
  if (choice.mode !== "none" || !target.date || !target.words) return choice;

  // Nothing that day: the same title on the nearest other days.
  const around = await loadEvents(
    dayjs(target.date).subtract(14, "day").startOf("day"),
    dayjs(target.date).add(14, "day").endOf("day"),
  );
  const nearby = rankEvents(around, { ...target, date: null }, now)
    .map(({ event }) => event)
    .sort(
      (a, b) =>
        Math.abs(dayjs(a.start?.dateTime || a.start?.date).diff(dayjs(target.date), "hour")) -
        Math.abs(dayjs(b.start?.dateTime || b.start?.date).diff(dayjs(target.date), "hour")),
    )
    .slice(0, 3);
  return { ...choice, nearby };
};

// The event an "after X" / "before X" / "for X" refers to, or null: a busy
// event that day (not the one being moved), matched by its words, or the
// first / last of the day when only that was said.
export const findAnchor = async (anchor, { now = dayjs(), exclude = null } = {}) => {
  if (!anchor) return null;
  const date = anchor.date || dayjs(now).format("YYYY-MM-DD");
  const from = dayjs(date).startOf("day");
  const to = dayjs(date).endOf("day");
  const events = (await loadDay(date)).filter(
    (event) =>
      isBusy(event) &&
      eventStart(event).isBefore(to) &&
      eventEnd(event).isAfter(from) &&
      !(exclude && eventKey(event) === eventKey(exclude)),
  );
  const target = {
    words: anchor.words,
    attendee: null,
    organizer: null,
    calendar: null,
    filters: [],
    time: null,
  };
  const which = anchor.which === "one" && !anchor.words ? "last" : anchor.which;
  return chooseEvents(rankEvents(events, target, now), which === "all" ? "one" : which, now).items[0] || null;
};

export const findTasks = (target) => {
  const tasks = selectAllTasks(store.getState());
  return chooseTasks(rankTasks(tasks, target, dayjs().format("YYYY-MM-DD")), target.which);
};

export const currentTask = (key) => selectAllTasks(store.getState()).find((task) => task.key === key) || null;
