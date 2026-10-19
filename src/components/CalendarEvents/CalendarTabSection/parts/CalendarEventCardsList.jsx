import useTimelineView from "../../../../hooks/useTimelineView";
import CalendarEventCard from "../CalendarEventCard";
import CalendarHolidayCard from "../CalendarHolidayCard";
import EmptyCalendarListSection from "../EmptyCalendarListSection";
import { TimelineDay } from "./timeline";

// The wrapper is what useScrollToCurrentTime / useOpenEventState measure, so
// it carries the ref in both list styles.
const EventItem = ({ event, eventRefs, children }) => (
  <div
    ref={(element) => {
      if (element) {
        eventRefs.current[event.id] = element;
      } else {
        delete eventRefs.current[event.id];
      }
    }}
  >
    {children}
  </div>
);

const CalendarEventCardsList = ({
  tabActive,
  selectedDateEventList,
  currentFullDate,
  isSortByAsc,
  publicHolidays,
  eventRefs,
  openEventIds,
  handleEventOpen,
  nextUpcomingEventId,
  setIsEventSectionLoading,
}) => {
  const isTimelineView = useTimelineView();

  const renderEvent = (event) => (
    <EventItem key={event.id} event={event} eventRefs={eventRefs}>
      <CalendarEventCard
        event={event}
        handleEventOpen={handleEventOpen}
        isOpen={openEventIds.includes(event.id)}
        isNextUpcoming={event.id === nextUpcomingEventId}
        setIsEventSectionLoading={setIsEventSectionLoading}
      />
    </EventItem>
  );

  // Timeline cells are sized to their time slot, so an event's full card opens
  // in an overlay instead of expanding in place.
  const renderDetail = (event, extraSections, { isGrouped = false } = {}) => (
    <CalendarEventCard
      event={event}
      layout="popup"
      extraSections={extraSections}
      isGrouped={isGrouped}
      handleEventOpen={() => {}}
      isOpen
      isNextUpcoming={false}
      setIsEventSectionLoading={setIsEventSectionLoading}
    />
  );

  switch (tabActive) {
    case "Meetings":
      // An empty day still shows the timeline: it's where you drag out a new
      // event. The empty-state prompt is for the plain list.
      if (!selectedDateEventList.length && !isTimelineView) {
        return <EmptyCalendarListSection />;
      }

      if (isTimelineView) {
        return (
          <TimelineDay
            eventList={selectedDateEventList}
            currentFullDate={currentFullDate}
            isSortByAsc={isSortByAsc}
            renderEvent={renderEvent}
            renderDetail={renderDetail}
            eventRefs={eventRefs}
            openEventIds={openEventIds}
          />
        );
      }

      return <>{selectedDateEventList.map(renderEvent)}</>;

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
