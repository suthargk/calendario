import { canEditEvent, findCalendarAccount, isWritableCalendar } from "../../CreateEvent/calendarAccounts";
import { isInvitation, isOrganizedByMe } from "./askMatch";

// Whether Ask may do an action to an event: the same rules the buttons
// follow (canEditEvent, useMoveEvent, the RSVP prompt), so Ask never does
// something the UI would hide. Pure.
//
// Returns { ok: true } or { ok: false, reason } where `reason` is an i18n
// key explaining why, plus `asGuest: true` for a delete of someone else's
// event (allowed, but Ask suggests declining instead).

const calendarOf = (event, calendarAccounts) =>
  findCalendarAccount(calendarAccounts, event.provider, event.accountId)?.allCalendars.find(
    ({ id }) => id === event.calendarId,
  );

const readOnlyReason = (event) => {
  if (event.provider === "zoom") return "askWhyZoom";
  if (event.eventType && event.eventType !== "default") return "askWhySpecialType";
  if (event.status === "cancelled") return "askWhyCancelled";
  return null;
};

export const checkEventAction = (op, event, calendarAccounts, { moveCalendar = false } = {}) => {
  const fixed = readOnlyReason(event);

  switch (op) {
    case "edit_event":
    case "move_event": {
      if (fixed) return { ok: false, reason: fixed };
      if (!canEditEvent(event, calendarAccounts)) {
        return {
          ok: false,
          reason: !isOrganizedByMe(event) && !event.guestsCanModify ? "askWhyGuest" : "askWhyReadOnly",
        };
      }
      if (moveCalendar) {
        if (event.provider === "outlook") return { ok: false, reason: "askWhyOutlookMove" };
        if (event.recurringEventId || event.recurrence) return { ok: false, reason: "askWhySeriesMove" };
        if (!isOrganizedByMe(event)) return { ok: false, reason: "askWhyGuest" };
      }
      return { ok: true };
    }
    case "delete_event": {
      if (fixed) return { ok: false, reason: fixed };
      if (!findCalendarAccount(calendarAccounts, event.provider, event.accountId)) {
        return { ok: false, reason: "askWhyReadOnly" };
      }
      const calendar = calendarOf(event, calendarAccounts);
      if (calendar && !isWritableCalendar(calendar)) return { ok: false, reason: "askWhyReadOnly" };
      return { ok: true, asGuest: isInvitation(event) };
    }
    case "rsvp":
      if (event.provider === "zoom") return { ok: false, reason: "askWhyZoom" };
      if (!isInvitation(event)) return { ok: false, reason: "askWhyNotInvited" };
      return { ok: true };
    case "duplicate_event":
      if (event.provider === "zoom") return { ok: false, reason: "askWhyZoom" };
      return { ok: true };
    case "join_meeting":
      return event.hangoutLink ? { ok: true } : { ok: false, reason: "askWhyNoLink" };
    default:
      return { ok: true };
  }
};

// Delete scope names as deleteEventInScope takes them.
export const DELETE_SCOPE = {
  this: "this_event",
  following: "this_and_following_events",
  all: "all_events",
};

// The scopes a repeating event offers for an op, matching the app's own
// dialogs: edits save "this" or "all" (useEditEventSubmit); deletes have
// all three, except Outlook's delete alert, which has no "all events".
export const scopesFor = (op, event) => {
  if (!event?.recurringEventId) return [];
  if (op === "delete_event") return event.provider === "outlook" ? ["this", "following"] : ["this", "following", "all"];
  return ["this", "all"];
};

// The scope a step ends up with: the words' scope when the event offers it,
// "this" when the words were vague (preselected, the user can change it),
// and for a "following" edit — which can't be saved yet — "all", flagged so
// the card says so.
export const resolveScope = (op, event, requested) => {
  const options = scopesFor(op, event);
  if (!options.length) return { scope: "this", options, ask: false };
  if (requested !== "auto" && options.includes(requested)) return { scope: requested, options, ask: false };
  if (requested === "following") return { scope: "all", options, ask: true, followingUnsupported: true };
  return { scope: "this", options, ask: true };
};

// How careful the review is. "run": no review at all. "review": one card,
// one button. "confirm": named consequences (deletes, emails to guests,
// whole series, more than one event).
export const TIER_ORDER = ["run", "review", "confirm"];
export const strictestTier = (tiers) =>
  tiers.reduce((worst, tier) => (TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(worst) ? tier : worst), "run");
