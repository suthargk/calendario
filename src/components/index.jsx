import React, { useEffect, useRef, useState } from 'react';

import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';

import useOpenEventRequest from '../appParts/useOpenEventRequest';
import { SET_CALENDAR_DATE } from '../store/actions';

import AppFooter from './common/AppFooter';
import ReviewPromptCard from './common/ReviewPromptCard';
import CalendarEvents from './CalendarEvents';
import CalendarHeader from './CalendarHeader';
import CreateEventHost from './CreateEvent/CreateEventHost';
import MinimalisticCalendar from './MinimalisticCalendar';
import SearchPage from './Search';
import TaskDetailHost from './Tasks/detail/TaskDetailHost';
import { FOCUS_TASK_SEARCH } from './Tasks/TaskSearchBar';
import Setting from './Setting';

const CalendarApp = ({
  isEventSectionLoading,
  isHolidaySectionLoading,
  setIsHolidaySectionLoading,
  setIsEventSectionLoading,
}) => {
  const [reset, setReset] = useState(Math.random());
  const [isSettingPageOpen, setIsSettingPageOpen] = useState(false);
  const [isSearchPageOpen, setIsSearchPageOpen] = useState(false);
  // Seeds SearchPage's query on open — set whenever a caller opens search
  // with a specific query already in hand (e.g. picking a recent search
  // straight from CalendarSearchBar's dropdown instead of the full search
  // page), left "" for every plain open (Cmd/Ctrl+K, clicking the bar with
  // no recent searches yet), which lands on the blank browse page as before.
  const [searchInitialQuery, setSearchInitialQuery] = useState("");
  // Id of a search result to auto-open on the main screen once its day's
  // events are loaded. CalendarEvents/CalendarListSection remounts fresh
  // every time search closes (it's swapped out, not overlaid), so this can't
  // live as that component's own state.
  const [pendingOpenEventId, setPendingOpenEventId] = useState(null);
  // Meetings / Tasks / Holidays — kept here rather than in CalendarEvents so
  // it survives a trip to the search page, and the footer and Cmd/Ctrl+K
  // can follow it.
  const [tabActive, setTabActive] = useState("Meetings");
  const tabActiveRef = useRef(tabActive);
  tabActiveRef.current = tabActive;

  const dispatch = useDispatch();

  // "Open event" on a reminder: jump to the event's day and expand it, the
  // same way picking a search result does (see useSearchPageActions.jsx).
  useOpenEventRequest(({ eventId, startMs }) => {
    const target = dayjs(startMs);
    dispatch({ type: SET_CALENDAR_DATE, payload: target });
    setIsSearchPageOpen(false);
    setIsSettingPageOpen(false);
    setPendingOpenEventId(eventId);
  });

  const handleOpenSearch = (query) => {
    setSearchInitialQuery(query || "");
    setIsSearchPageOpen(true);
  };

  const handleCloseSearch = (eventId) => {
    setIsSearchPageOpen(false);
    if (eventId) setPendingOpenEventId(eventId);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.keyCode === 75)) {
        e.preventDefault();
        // On the Tasks tab it searches the tasks, in place.
        if (tabActiveRef.current === "Tasks") {
          window.dispatchEvent(new CustomEvent(FOCUS_TASK_SEARCH));
          return;
        }
        setIsSearchPageOpen((prev) => {
          if (!prev) setSearchInitialQuery("");
          return !prev;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (isSearchPageOpen) {
    return (
      <SearchPage
        onClose={handleCloseSearch}
        initialQuery={searchInitialQuery}
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
    );
  }

  if (isSettingPageOpen) {
    return <Setting setIsSettingPageOpen={setIsSettingPageOpen} />;
  }

  return (
    <div className="h-full flex flex-col space-y-3">
      <CalendarHeader
        reset={reset}
        setReset={setReset}
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
        handleSettingPage={() => setIsSettingPageOpen(true)}
      />
      <MinimalisticCalendar
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
      <CalendarEvents
        setIsEventSectionLoading={setIsEventSectionLoading}
        isEventSectionLoading={isEventSectionLoading}
        isHolidaySectionLoading={isHolidaySectionLoading}
        onOpenSearch={handleOpenSearch}
        pendingOpenEventId={pendingOpenEventId}
        onPendingEventOpened={() => setPendingOpenEventId(null)}
        tabActive={tabActive}
        setTabActive={setTabActive}
      />
      <ReviewPromptCard ready={!isEventSectionLoading} />
      <AppFooter isTasksTab={tabActive === "Tasks"} />
      <CreateEventHost
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
      <TaskDetailHost />
    </div>
  );
};

export default CalendarApp;
