import { useEffect, useRef } from "react";

import dayjs from "dayjs";

const getCurrentTimeEventId = (selectedDateEventList, currentFullDate) => {
  if (!selectedDateEventList.length) return null;

  const selectedDate = dayjs(
    new Date(
      currentFullDate.year,
      currentFullDate.month,
      currentFullDate.date,
    ),
  );

  if (!selectedDate.isSame(dayjs(), "day")) return null;

  const now = dayjs();
  const timedEvents = selectedDateEventList
    .filter((event) => event.start?.dateTime || event.start?.date)
    .map((event) => {
      const startsAt = dayjs(event.start.dateTime || event.start.date);
      const endsAt = dayjs(
        event.end?.dateTime || event.end?.date || startsAt,
      );

      return {
        event,
        startsAt,
        endsAt,
      };
    })
    .filter(({ startsAt }) => startsAt.isValid())
    .sort((a, b) => a.startsAt.valueOf() - b.startsAt.valueOf());

  if (!timedEvents.length) return null;

  const activeEvent = timedEvents.find(({ startsAt, endsAt }) => {
    return now.isAfter(startsAt) && now.isBefore(endsAt);
  });

  if (activeEvent) return activeEvent.event.id;

  const upcomingEvent = timedEvents.find(({ startsAt }) => {
    return startsAt.isAfter(now);
  });

  return (
    upcomingEvent?.event.id || timedEvents[timedEvents.length - 1].event.id
  );
};

// Auto-scrolls the event list to whichever event is happening right now (or
// the next upcoming one) when a day's list comes into view: on opening, on
// switching day or tab, and once a full (re)load finishes. Changes to the
// events themselves — creating, editing, dragging one, a background sync —
// leave the scroll where it is: jumping away from what was just changed is
// disorienting.
//
// While the list is open it's re-checked every minute, but it only moves
// when a different event has become the current one, and never after the
// user has scrolled or otherwise used the list themselves.
export default function useScrollToCurrentTime({
  listRef,
  eventRefs,
  tabActive,
  shouldScrollWithTime,
  isEventSectionLoading,
  isHolidaySectionLoading,
  selectedDateEventList,
  currentFullDate,
}) {
  // Read at scroll time rather than listed as effect dependencies: a new
  // event list alone must not trigger a scroll.
  const latest = useRef({});
  latest.current = { selectedDateEventList, currentFullDate };
  // The event last scrolled to, and whether the user has taken over since.
  const lastTargetId = useRef(null);
  const hasUserScrolled = useRef(false);

  const isReady =
    shouldScrollWithTime &&
    tabActive === "Meetings" &&
    !isEventSectionLoading &&
    !isHolidaySectionLoading;
  // A new object on every SET_CALENDAR_DATE, even for the same day.
  const dayKey = `${currentFullDate.year}-${currentFullDate.month}-${currentFullDate.date}`;

  const scrollToCurrentTimeEvent = () => {
    const eventId = getCurrentTimeEventId(
      latest.current.selectedDateEventList,
      latest.current.currentFullDate,
    );
    lastTargetId.current = eventId;
    const listElement = listRef.current;
    const eventElement = eventRefs.current[eventId];

    if (!eventId || !listElement || !eventElement) return;

    const listRect = listElement.getBoundingClientRect();
    const eventRect = eventElement.getBoundingClientRect();
    // Honour the element's scroll-margin-top: timeline cells set one so
    // the pinned Now bar and the hour label above don't cover the event.
    const scrollMargin =
      parseFloat(getComputedStyle(eventElement).scrollMarginTop) || 0;
    const scrollTop =
      listElement.scrollTop + (eventRect.top - listRect.top) - scrollMargin;

    listElement.scrollTo({
      top: Math.max(scrollTop, 0),
      behavior: "smooth",
    });
  };

  // Arriving at a day's list.
  useEffect(() => {
    if (!isReady) return undefined;
    hasUserScrolled.current = false;
    const timeout = setTimeout(scrollToCurrentTimeEvent, 100);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, dayKey]);

  // Anything the user does in the list (wheel, touch, keys, a press on an
  // event or the scrollbar) means they're looking at something: stop
  // following the clock until they next arrive at a day.
  useEffect(() => {
    const listElement = listRef.current;
    if (!isReady || !listElement) return undefined;
    const takeOver = () => {
      hasUserScrolled.current = true;
    };
    const events = ["wheel", "touchmove", "keydown", "pointerdown"];
    events.forEach((type) => listElement.addEventListener(type, takeOver, { passive: true }));
    return () =>
      events.forEach((type) => listElement.removeEventListener(type, takeOver));
    // listRef is a ref passed in from the caller — stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, dayKey]);

  // Following the clock: only when the current event has changed.
  useEffect(() => {
    if (!isReady) return undefined;
    const interval = setInterval(() => {
      if (hasUserScrolled.current) return;
      const eventId = getCurrentTimeEventId(
        latest.current.selectedDateEventList,
        latest.current.currentFullDate,
      );
      if (eventId !== lastTargetId.current) scrollToCurrentTimeEvent();
    }, 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);
}
