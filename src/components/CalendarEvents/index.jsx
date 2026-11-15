import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import dayjs from 'dayjs';
import { connect } from 'react-redux';

import {
  getEventSortByTime,
  getSelectedDateEvents,
} from '../../utils';
import {
  SCROLL_WITH_TIME_CHANGE_EVENT,
  SCROLL_WITH_TIME_STORAGE_KEY,
} from '../Setting/Appearance/ScrollWithTime';
import { selectHasCalendarAccount } from '../../store/selectors';
import TaskSearchBar from '../Tasks/TaskSearchBar';
import TasksTab from '../Tasks/TasksTab';
import InsightsTab from '../Insights/InsightsTab';
import CalendarSearchBar from './CalendarSearchBar';
import CalendarTabSection from './CalendarTabSection';
import CalendarListSection from './CalendarTabSection/CalendarListSection';
import MonthSyncStatus from './MonthSyncStatus';

const getScrollWithTimeValue = () => {
  return localStorage.getItem(SCROLL_WITH_TIME_STORAGE_KEY) === "true";
};

const CalendarEvents = ({
  isEventSectionLoading,
  isHolidaySectionLoading,
  currentFullDate,
  confirmedEventList,
  cancelledEventList,
  setIsEventSectionLoading,
  onOpenSearch,
  pendingOpenEventId,
  onPendingEventOpened,
  tabActive: requestedTab,
  setTabActive,
  hasTaskAccounts,
}) => {
  const [taskQuery, setTaskQuery] = useState("");
  // Tasks needs a Google or Outlook account; without one it falls back.
  const tabActive = requestedTab === "Tasks" && !hasTaskAccounts ? "Meetings" : requestedTab;
  const [isSortByAsc, setIsSortByAsc] = useState(true);
  const [shouldScrollWithTime, setShouldScrollWithTime] = useState(
    getScrollWithTimeValue
  );

  useEffect(() => {
    const handleScrollWithTimeChange = (event) => {
      setShouldScrollWithTime(Boolean(event.detail));
    };

    window.addEventListener(
      SCROLL_WITH_TIME_CHANGE_EVENT,
      handleScrollWithTimeChange
    );

    return () => {
      window.removeEventListener(
        SCROLL_WITH_TIME_CHANGE_EVENT,
        handleScrollWithTimeChange
      );
    };
  }, []);

  const handleSortEvent = () => {
    setIsSortByAsc(!isSortByAsc);
  };

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  const currentFullDateFormat = dayjs(
    new Date(currentFullDate.year, currentFullDate.month, currentFullDate.date)
  ).format("YYYY-MM-DD");

  const selectedDateEventList = useMemo(() => {
    const list = getSelectedDateEvents(
      confirmedEventList,
      cancelledEventList,
      currentFullDate
    );

    return getEventSortByTime(list, isSortByAsc);
  }, [confirmedEventList, currentFullDateFormat, isSortByAsc]);

  return (
    <div className="space-y-3 flex flex-col flex-1 min-h-0">
      {tabActive === "Tasks" ? (
        <TaskSearchBar value={taskQuery} onChange={setTaskQuery} />
      ) : (
        <CalendarSearchBar
          handleSortEvent={handleSortEvent}
          isSortByAsc={isSortByAsc}
          onOpenSearch={onOpenSearch}
        />
      )}
      <CalendarTabSection tabActive={tabActive} handleTab={handleTab} showTasks={hasTaskAccounts} />
      {tabActive === "Tasks" ? (
        <TasksTab query={taskQuery} />
      ) : tabActive === "Insights" ? (
        <InsightsTab />
      ) : (
        <>
          <MonthSyncStatus />
          <CalendarListSection
            tabActive={tabActive}
            isEventSectionLoading={isEventSectionLoading}
            isHolidaySectionLoading={isHolidaySectionLoading}
            selectedDateEventList={selectedDateEventList}
            currentFullDate={currentFullDate}
            isSortByAsc={isSortByAsc}
            shouldScrollWithTime={shouldScrollWithTime}
            setIsEventSectionLoading={setIsEventSectionLoading}
            pendingOpenEventId={pendingOpenEventId}
            onPendingEventOpened={onPendingEventOpened}
          />
        </>
      )}
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentFullDate: state.calendar,
    confirmedEventList: state.events.confirmedEventList,
    cancelledEventList: state.events.cancelledEventList,
    hasTaskAccounts: selectHasCalendarAccount(state),
  };
};

export default connect(mapStateToProps, null)(CalendarEvents);
