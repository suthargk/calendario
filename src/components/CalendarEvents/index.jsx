import {
  useMemo,
  useState,
} from 'react';

import dayjs from 'dayjs';
import { connect } from 'react-redux';

import { SEARCH_VALUE } from '../../store/actions';
import {
  getEventSortByTime,
  getSelectedDateEvents,
} from '../../utils';
import CalendarSearchBar from './CalendarSearchBar';
import CalendarTabSection from './CalendarTabSection';
import CalendarListSection from './CalendarTabSection/CalendarListSection';

const CalendarEvents = ({
  isEventSectionLoading,
  isHolidaySectionLoading,
  currentFullDate,
  confirmedEventList,
  cancelledEventList,
  searchValue,
  dispatch,
  setIsEventSectionLoading,
}) => {
  const [tabActive, setTabActive] = useState("Meetings");
  const [isSortByAsc, setIsSortByAsc] = useState(true);

  const handleSortEvent = () => {
    setIsSortByAsc(!isSortByAsc);
  };

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  const handleChange = (value) => {
    dispatch({
      type: SEARCH_VALUE,
      payload: value,
    });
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

    const searchList = list.filter((item) =>
      item.summary.toLowerCase().includes(searchValue.toLowerCase())
    );

    return getEventSortByTime(searchList, isSortByAsc);
  }, [confirmedEventList, currentFullDateFormat, searchValue, isSortByAsc]);

  return (
    <div className="space-y-3">
      <CalendarSearchBar
        searchValue={searchValue}
        handleChange={handleChange}
        handleSortEvent={handleSortEvent}
        isSortByAsc={isSortByAsc}
      />
      <CalendarTabSection tabActive={tabActive} handleTab={handleTab} />
      <CalendarListSection
        tabActive={tabActive}
        isEventSectionLoading={isEventSectionLoading}
        isHolidaySectionLoading={isHolidaySectionLoading}
        selectedDateEventList={selectedDateEventList}
        setIsEventSectionLoading={setIsEventSectionLoading}
      />
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentFullDate: state.calendar,
    confirmedEventList: state.events.confirmedEventList,
    cancelledEventList: state.events.cancelledEventList,
    searchValue: state.calendar.searchValue,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapDispatchToProps)(CalendarEvents);
