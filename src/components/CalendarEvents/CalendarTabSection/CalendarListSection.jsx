import React, { useEffect, useRef, useState } from "react";

import dayjs from "dayjs";
import { motion } from "framer-motion";
import { connect } from "react-redux";

import useExpandMultipleEvents from "../../../hooks/useExpandMultipleEvents";
import CalendarEventCard from "./CalendarEventCard";
import CalendarHolidayCard from "./CalendarHolidayCard";
import EmptyCalendarListSection from "./EmptyCalendarListSection";
import SkeletonEventCard from "./SkeletonEventCard";

const SKELETON_CARD_COUNT = 5;

const CalendarListSection = ({
  tabActive,
  publicHolidays,
  isHolidaySectionLoading,
  isEventSectionLoading,
  selectedDateEventList,
  currentFullDate,
  shouldScrollWithTime,
  setIsEventSectionLoading,
  pendingOpenEventId,
  onPendingEventOpened,
}) => {
  const shouldExpandMultipleEvents = useExpandMultipleEvents();
  const [openEventIds, setOpenEventIds] = useState([]);
  const [now, setNow] = useState(() => dayjs());
  const listRef = useRef(null);
  const eventRefs = useRef({});

  useEffect(() => {
    const interval = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Only the single soonest not-yet-started event within the next day gets
  // the "starts in" tag, so it doesn't clutter every future event. Gated by
  // how soon the event starts rather than requiring the viewed day to equal
  // today's real date — an event at e.g. 00:00 lives in tomorrow's day
  // bucket, but is still imminent while it's 23:55 today, and the moment the
  // calendar day actually turns over it's no longer "upcoming" at all.
  const NEXT_UPCOMING_WINDOW_MINUTES = 24 * 60;

  const getNextUpcomingEventId = () => {
    if (!selectedDateEventList.length) return null;

    const upcomingEvent = selectedDateEventList
      .filter((event) => event.start?.dateTime)
      .map((event) => ({ event, startsAt: dayjs(event.start.dateTime) }))
      .filter(
        ({ startsAt }) =>
          startsAt.isValid() &&
          startsAt.isAfter(now) &&
          startsAt.diff(now, "minute") <= NEXT_UPCOMING_WINDOW_MINUTES,
      )
      .sort((a, b) => a.startsAt.valueOf() - b.startsAt.valueOf())[0];

    return upcomingEvent?.event.id || null;
  };

  const nextUpcomingEventId = getNextUpcomingEventId();

  const getCurrentTimeEventId = () => {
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
      const eventId = getCurrentTimeEventId();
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
  }, [
    tabActive,
    shouldScrollWithTime,
    isEventSectionLoading,
    isHolidaySectionLoading,
    selectedDateEventList,
    currentFullDate,
  ]);

  // Auto-opens a search-selected event once its day's events have loaded.
  // The event may not be in selectedDateEventList yet on the render right
  // after search closes (its month can still be fetching), so this keeps
  // re-checking as the list updates rather than firing once on mount.
  useEffect(() => {
    if (!pendingOpenEventId || isEventSectionLoading || isHolidaySectionLoading) {
      return;
    }

    const targetEvent = selectedDateEventList.find(
      (event) => event.id === pendingOpenEventId
    );
    if (!targetEvent) return;

    setOpenEventIds((prevOpenEventIds) =>
      prevOpenEventIds.includes(pendingOpenEventId)
        ? prevOpenEventIds
        : shouldExpandMultipleEvents
          ? [...prevOpenEventIds, pendingOpenEventId]
          : [pendingOpenEventId]
    );
    onPendingEventOpened?.();

    const timeout = setTimeout(() => {
      const listElement = listRef.current;
      const eventElement = eventRefs.current[pendingOpenEventId];
      if (!listElement || !eventElement) return;

      const listRect = listElement.getBoundingClientRect();
      const eventRect = eventElement.getBoundingClientRect();
      const scrollTop =
        listElement.scrollTop + (eventRect.top - listRect.top);

      listElement.scrollTo({
        top: Math.max(scrollTop, 0),
        behavior: "smooth",
      });
    }, 150);

    return () => clearTimeout(timeout);
  }, [
    pendingOpenEventId,
    selectedDateEventList,
    isEventSectionLoading,
    isHolidaySectionLoading,
    shouldExpandMultipleEvents,
    onPendingEventOpened,
  ]);

  const getEventCards = () => {
    switch (tabActive) {
      case "Meetings":
        if (!selectedDateEventList.length) return <EmptyCalendarListSection />;
        return (
          <>
            {selectedDateEventList.map((event) => {
              return (
                <div
                  key={event.id}
                  ref={(element) => {
                    if (element) {
                      eventRefs.current[event.id] = element;
                    } else {
                      delete eventRefs.current[event.id];
                    }
                  }}
                >
                  <CalendarEventCard
                    event={event}
                    handleEventOpen={handleEventOpen}
                    isOpen={openEventIds.includes(event.id)}
                    isNextUpcoming={event.id === nextUpcomingEventId}
                    setIsEventSectionLoading={setIsEventSectionLoading}
                  />
                </div>
              );
            })}
          </>
        );

      case "Holidays":
        return (
          <>
            {publicHolidays.map((holiday) => {
              return <CalendarHolidayCard key={holiday.id} holiday={holiday} />;
            })}
          </>
        );
      default:
        break;
    }
  };

  // With multi-expand off, opening an event collapses any other open event
  // (accordion behaviour). With it on, events can be expanded independently.
  const handleEventOpen = (id) => {
    setOpenEventIds((prevOpenEventIds) => {
      const isOpen = prevOpenEventIds.includes(id);

      if (!shouldExpandMultipleEvents) {
        return isOpen ? [] : [id];
      }

      return isOpen
        ? prevOpenEventIds.filter((openId) => openId !== id)
        : [...prevOpenEventIds, id];
    });
  };

  if (isEventSectionLoading || isHolidaySectionLoading)
    return (
      <div className="space-y-1 overflow-hidden flex-1 min-h-0">
        {Array.from({ length: SKELETON_CARD_COUNT }).map((_, index) => (
          <SkeletonEventCard key={index} />
        ))}
      </div>
    );

  return (
    <motion.div
      ref={listRef}
      // Keyed on the selected day as well as the tab, so picking another
      // date remounts the list and replays the entrance animation.
      key={`${tabActive}-${currentFullDate.year}-${currentFullDate.month}-${currentFullDate.date}`}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-2 overflow-auto flex-1 min-h-0"
      // Opt out of Chrome's implicit Tab stop for scrollable regions — see
      // Setting/index.jsx's identical comment.
      tabIndex={-1}
    >
      {getEventCards()}
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    publicHolidays: state.events.publicHolidays,
  };
};

export default connect(mapStateToProps, null)(CalendarListSection);
