import { describe, expect, it } from "vitest";

import {
  initialReviewPromptState,
  markShown,
  markStatus,
  recordOpen,
  shouldShowReviewPrompt,
} from "./reviewPrompt";

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 0, 1, 12).getTime();

// A user who has opened the popup on `days` consecutive days from T0.
const openedOnDays = (days) => {
  let state = null;
  for (let i = 0; i < days; i += 1) state = recordOpen(state, T0 + i * DAY);
  return state;
};

describe("recordOpen", () => {
  it("starts the clock on the first open", () => {
    expect(recordOpen(null, T0)).toMatchObject({
      firstSeenAt: T0,
      openDayCount: 1,
      status: "pending",
    });
  });

  it("counts each day once", () => {
    const once = recordOpen(null, T0);
    expect(recordOpen(once, T0 + 60 * 1000).openDayCount).toBe(1);
    expect(recordOpen(once, T0 + DAY).openDayCount).toBe(2);
  });
});

describe("shouldShowReviewPrompt", () => {
  it("waits for 7 days since first seen", () => {
    const state = openedOnDays(6);
    expect(shouldShowReviewPrompt(state, T0 + 6 * DAY)).toBe(false);
    expect(shouldShowReviewPrompt(state, T0 + 7 * DAY)).toBe(true);
  });

  it("waits for 5 days of use", () => {
    const state = { ...initialReviewPromptState(T0), openDayCount: 4 };
    expect(shouldShowReviewPrompt(state, T0 + 30 * DAY)).toBe(false);
    expect(
      shouldShowReviewPrompt({ ...state, openDayCount: 5 }, T0 + 30 * DAY),
    ).toBe(true);
  });

  it("snoozes 14 days, then 30, then stops after 3 showings", () => {
    let now = T0 + 7 * DAY;
    let state = markShown(openedOnDays(7), now);

    expect(shouldShowReviewPrompt(state, now + 13 * DAY)).toBe(false);
    now += 14 * DAY;
    expect(shouldShowReviewPrompt(state, now)).toBe(true);
    state = markShown(state, now);

    expect(shouldShowReviewPrompt(state, now + 29 * DAY)).toBe(false);
    now += 30 * DAY;
    expect(shouldShowReviewPrompt(state, now)).toBe(true);
    state = markShown(state, now);

    expect(shouldShowReviewPrompt(state, now + 365 * DAY)).toBe(false);
  });

  it("never shows again once rated or declined", () => {
    const state = openedOnDays(7);
    const later = T0 + 365 * DAY;
    expect(shouldShowReviewPrompt(markStatus(state, "rated", later), later)).toBe(false);
    expect(shouldShowReviewPrompt(markStatus(state, "declined", later), later)).toBe(false);
  });

  it("rating from Settings before any state exists still sticks", () => {
    expect(markStatus(null, "rated", T0).status).toBe("rated");
  });
});
