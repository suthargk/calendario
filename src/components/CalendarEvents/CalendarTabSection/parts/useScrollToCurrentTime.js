import { useEffect } from "react";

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
// the next upcoming one) — re-checked every minute so the list keeps
// tracking as events start/end, not just once on mount.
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
  useEffect(() => {
    if (
      !shouldScrollWithTime ||
      tabActive !== "Meetings" ||
      isEventSectionLoading ||
      isHolidaySectionLoading
    ) {
      return;
    }

    const scrollToCurrentTimeEvent = () => {
      const eventId = getCurrentTimeEventId(selectedDateEventList, currentFullDate);
      const listElement = listRef.current;
      const eventElement = eventRefs.current[eventId];

      if (!eventId || !listElement || !eventElement) return;

      const listRect = listElement.getBoundingClientRect();
      const eventRect = eventElement.getBoundingClientRect();
      const scrollTop =
        listElement.scrollTop + (eventRect.top - listRect.top);

      listElement.scrollTo({
        top: Math.max(scrollTop, 0),
        behavior: "smooth",
      });
    };

    const timeout = setTimeout(scrollToCurrentTimeEvent, 100);
    const interval = setInterval(scrollToCurrentTimeEvent, 60000);

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
    // listRef/eventRefs are refs passed in from the caller — stable across
    // renders regardless of how they reach this hook, so intentionally left
    // out of the dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tabActive,
    shouldScrollWithTime,
    isEventSectionLoading,
    isHolidaySectionLoading,
    selectedDateEventList,
    currentFullDate,
  ]);
}
