import { colors } from "../../../color";

export const generateUserProfile = (user_name) => {
  const userName = user_name.split(" ");

  return userName.length === 1
    ? userName[0].slice(0, 2)
    : userName[0][0] + userName[1][0];
};

export const pickColor = () => colors[Math.trunc(Math.random() * colors.length)];

const eventColorKey = (item) => `${item.id}-${item.calendarId || "primary"}`;

// `existingItems` lets a caller carry forward colors already assigned in a
// prior render — without it, every ADD_EVENTS dispatch (initial load, a
// manual resync, and the 1-minute poll-tick refetch alike) re-rolled every
// event's and attendee's color from scratch via pickColor(), so the whole
// calendar visibly reshuffled colors every time, even when nothing had
// actually changed. Mirrors the same reuse-if-known / pick-if-new pattern
// mergeEventVisuals (events.js, for single-event UPDATE_EVENT) already uses.
export const getColorOnEventCard = (events, existingItems = []) => {
  const existingByKey = new Map(
    existingItems.filter((item) => item?.color).map((item) => [eventColorKey(item), item])
  );

  return events.items.map((event) => {
    const existing = existingByKey.get(eventColorKey(event));
    // An event that arrives already colored (the month cache colors events
    // as it stores them) keeps that color.
    const colorName = existing?.color || event.color || pickColor();

    const existingAttendeesByEmail = new Map(
      (existing?.attendees || [])
        .filter((attendee) => attendee?.email)
        .map((attendee) => [attendee.email, attendee])
    );

    const attendeesWithColor = event?.attendees?.length
      ? event.attendees.map((attendee) => {
          const existingAttendee = attendee?.email
            ? existingAttendeesByEmail.get(attendee.email)
            : null;
          return { ...attendee, color: existingAttendee?.color || attendee.color || pickColor() };
        })
      : [];

    return { ...event, attendees: attendeesWithColor, color: colorName };
  });
};
