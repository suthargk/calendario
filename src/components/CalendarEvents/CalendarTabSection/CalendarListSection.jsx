import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import dayjs from 'dayjs';
import { motion } from 'framer-motion';
import { connect } from 'react-redux';

import Loader from '../../common/Loader';
import CalendarEventCard from './CalendarEventCard';
import CalendarHolidayCard from './CalendarHolidayCard';
import EmptyCalendarListSection from './EmptyCalendarListSection';

const CalendarListSection = ({
  tabActive,
  publicHolidays,
  isHolidaySectionLoading,
  isEventSectionLoading,
  selectedDateEventList,
  currentFullDate,
  shouldScrollWithTime,
  setIsEventSectionLoading,
}) => {
  const [isEventOpenId, setIsEventOpenId] = useState(null);
  const listRef = useRef(null);
  const eventRefs = useRef({});

  const getCurrentTimeEventId = () => {
    if (!selectedDateEventList.length) return null;

    const selectedDate = dayjs(
      new Date(currentFullDate.year, currentFullDate.month, currentFullDate.date)
    );

    if (!selectedDate.isSame(dayjs(), "day")) return null;

    const now = dayjs();
    const timedEvents = selectedDateEventList
      .filter((event) => event.start?.dateTime || event.start?.date)
      .map((event) => {
        const startsAt = dayjs(event.start.dateTime || event.start.date);
        const endsAt = dayjs(event.end?.dateTime || event.end?.date || startsAt);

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

    return upcomingEvent?.event.id || timedEvents[timedEvents.length - 1].event.id;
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

      const scrollTop = eventElement.offsetTop - listElement.offsetTop;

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
                    isEventOpenId={isEventOpenId}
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

  const handleEventOpen = (id) => {
    isEventOpenId === id ? setIsEventOpenId(null) : setIsEventOpenId(id);
  };

  if (isEventSectionLoading || isHolidaySectionLoading)
    return <Loader style={{ height: "20.03rem" }} />;

  return (
    <motion.div
      ref={listRef}
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      style={{ height: "20.03rem" }}
      className="space-y-2 overflow-auto"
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
