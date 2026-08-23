import CalendarEventCard from "../CalendarEventCard";
import CalendarHolidayCard from "../CalendarHolidayCard";
import EmptyCalendarListSection from "../EmptyCalendarListSection";

const CalendarEventCardsList = ({
  tabActive,
  selectedDateEventList,
  publicHolidays,
  eventRefs,
  openEventIds,
  handleEventOpen,
  nextUpcomingEventId,
  setIsEventSectionLoading,
}) => {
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
      return null;
  }
};

export default CalendarEventCardsList;
