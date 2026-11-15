import { useRef } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import useExpandMultipleEvents from "../../../hooks/useExpandMultipleEvents";
import useTimelineView from "../../../hooks/useTimelineView";
import CreateEventButton from "./CreateEventButton";
import HolidayStrip from "./HolidayStrip";
import CalendarEventCardsList from "./parts/CalendarEventCardsList";
import useNextUpcomingEventId from "./parts/useNextUpcomingEventId";
import useOpenEventState from "./parts/useOpenEventState";
import useScrollToCurrentTime from "./parts/useScrollToCurrentTime";
import SkeletonEventCard from "./SkeletonEventCard";
import TimelineSkeleton from "./parts/TimelineSkeleton";

const SKELETON_CARD_COUNT = 5;

const CalendarListSection = ({
  tabActive,
  publicHolidays,
  isHolidaySectionLoading,
  isEventSectionLoading,
  selectedDateEventList,
  currentFullDate,
  isSortByAsc,
  shouldScrollWithTime,
  setIsEventSectionLoading,
  pendingOpenEventId,
  onPendingEventOpened,
}) => {
  const shouldExpandMultipleEvents = useExpandMultipleEvents();
  const isTimelineView = useTimelineView();
  const listRef = useRef(null);
  const eventRefs = useRef({});
  // The month whose events last finished loading. Events are fetched a month
  // at a time, so while that same month re-loads (a sync), an empty day is
  // already known to be empty.
  const loadedMonthRef = useRef(null);
  const monthKey = `${currentFullDate.year}-${currentFullDate.month}`;
  if (!isEventSectionLoading) loadedMonthRef.current = monthKey;

  const nextUpcomingEventId = useNextUpcomingEventId(selectedDateEventList);

  useScrollToCurrentTime({
    listRef,
    eventRefs,
    tabActive,
    shouldScrollWithTime,
    isEventSectionLoading,
    isHolidaySectionLoading,
    selectedDateEventList,
    currentFullDate,
  });

  const { openEventIds, handleEventOpen } = useOpenEventState({
    listRef,
    eventRefs,
    selectedDateEventList,
    isEventSectionLoading,
    isHolidaySectionLoading,
    shouldExpandMultipleEvents,
    pendingOpenEventId,
    onPendingEventOpened,
  });

  if (isEventSectionLoading || isHolidaySectionLoading) {
    // Timeline view loads as the timeline itself.
    if (isTimelineView && tabActive === "Meetings") {
      return (
        <TimelineSkeleton
          isKnownEmpty={loadedMonthRef.current === monthKey && !selectedDateEventList.length}
        />
      );
    }

    return (
      <div className="space-y-1 overflow-hidden flex-1 min-h-0">
        {Array.from({ length: SKELETON_CARD_COUNT }).map((_, index) => (
          <SkeletonEventCard key={index} />
        ))}
      </div>
    );
  }

  const shouldShowCreateButton = tabActive === "Meetings";

  return (
    <div className="relative flex flex-col flex-1 min-h-0">
      {tabActive === "Meetings" && !isTimelineView && (
        <HolidayStrip publicHolidays={publicHolidays} currentFullDate={currentFullDate} />
      )}
      <motion.div
        ref={listRef}
        // Keyed on the selected day as well as the tab, so picking another
        // date remounts the list and replays the entrance animation.
        key={`${tabActive}-${currentFullDate.year}-${currentFullDate.month}-${currentFullDate.date}`}
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -10, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className={`space-y-2 overflow-auto flex-1 min-h-0 ${
          // Room to scroll the last card clear of the floating button.
          shouldShowCreateButton ? "pb-12" : ""
        }`}
        // Opt out of Chrome's implicit Tab stop for scrollable regions — see
        // Setting/index.jsx's identical comment.
        tabIndex={-1}
      >
        <CalendarEventCardsList
          tabActive={tabActive}
          selectedDateEventList={selectedDateEventList}
          currentFullDate={currentFullDate}
          isSortByAsc={isSortByAsc}
          eventRefs={eventRefs}
          openEventIds={openEventIds}
          handleEventOpen={handleEventOpen}
          nextUpcomingEventId={nextUpcomingEventId}
          setIsEventSectionLoading={setIsEventSectionLoading}
        />
      </motion.div>
      {shouldShowCreateButton && (
        <CreateEventButton
          className="absolute bottom-1 right-1 z-20"
          // The timeline has no empty-state prompt of its own, so it keeps the button.
          isListEmpty={!selectedDateEventList.length && !isTimelineView}
        />
      )}
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    publicHolidays: state.events.publicHolidays,
  };
};

export default connect(mapStateToProps, null)(CalendarListSection);
