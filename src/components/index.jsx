import React, { useEffect, useState } from 'react';

import dayjs from 'dayjs';
import { useDispatch, useStore } from 'react-redux';

import useOpenEventRequest from '../appParts/useOpenEventRequest';
import { SET_CALENDAR_DATE } from '../store/actions';
import { fetchEventsAPI, fetchHolidayAPI } from '../store/services/utils';

import AppFooter from './common/AppFooter';
import CalendarEvents from './CalendarEvents';
import CalendarHeader from './CalendarHeader';
import CreateEventHost from './CreateEvent/CreateEventHost';
import MinimalisticCalendar from './MinimalisticCalendar';
import SearchPage from './Search';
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

  const dispatch = useDispatch();
  const store = useStore();

  // "Open event" on a reminder: jump to the event's day and expand it, the
  // same way picking a search result does (see useSearchPageActions.jsx).
  useOpenEventRequest(({ eventId, startMs }) => {
    const target = dayjs(startMs);
    const { month, year } = store.getState().calendar;
    dispatch({ type: SET_CALENDAR_DATE, payload: target });
    if (target.month() !== month || target.year() !== year) {
      fetchEventsAPI(target.year(), target.month(), setIsEventSectionLoading);
      fetchHolidayAPI(target.year(), target.month(), setIsHolidaySectionLoading);
    }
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
      />
      <AppFooter />
      <CreateEventHost
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
    </div>
  );
};

export default CalendarApp;
