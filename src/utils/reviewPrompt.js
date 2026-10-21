// When to ask for a Chrome Web Store review. Pure functions over the stored
// state (see store/services/reviewPromptStorage.js) so the timing rules can
// be tested without chrome.* or a clock.
//
// State shape:
//   firstSeenAt   ms of the first popup open with this logic (install, or the
//                 update that shipped it — existing users start fresh)
//   openDayCount  distinct local days the popup has been opened on
//   lastOpenDay   "YYYY-MM-DD" of the latest counted open
//   shownCount    times the card has been shown
//   lastShownAt   ms the card was last shown (0 = never)
//   status        "pending" | "rated" | "declined"

const DAY_MS = 24 * 60 * 60 * 1000;

export const MIN_DAYS_SINCE_FIRST_SEEN = 7;
export const MIN_OPEN_DAYS = 5;
// Days to wait before the 1st, 2nd and 3rd showing, counted from the
// previous one. Its length is also the most times the card is ever shown.
export const SNOOZE_DAYS = [0, 14, 30];

const localDayKey = (now) => {
  const d = new Date(now);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const initialReviewPromptState = (now) => ({
  firstSeenAt: now,
  openDayCount: 0,
  lastOpenDay: null,
  shownCount: 0,
  lastShownAt: 0,
  status: "pending",
});

// Counts today as an open day (once per day). A missing state starts the
// clock now.
export const recordOpen = (state, now) => {
  const base = state || initialReviewPromptState(now);
  const today = localDayKey(now);
  if (base.lastOpenDay === today) return base;
  return { ...base, lastOpenDay: today, openDayCount: base.openDayCount + 1 };
};

export const shouldShowReviewPrompt = (state, now) => {
  if (!state || state.status !== "pending") return false;
  if (state.shownCount >= SNOOZE_DAYS.length) return false;
  if (now - state.firstSeenAt < MIN_DAYS_SINCE_FIRST_SEEN * DAY_MS) return false;
  if (state.openDayCount < MIN_OPEN_DAYS) return false;
  return now - state.lastShownAt >= SNOOZE_DAYS[state.shownCount] * DAY_MS;
};

// Counted when the card appears, not when it's dismissed — closing the
// popup without answering is a "maybe later" too.
export const markShown = (state, now) => ({
  ...state,
  shownCount: state.shownCount + 1,
  lastShownAt: now,
});

export const markStatus = (state, status, now) => ({
  ...(state || initialReviewPromptState(now)),
  status,
});
