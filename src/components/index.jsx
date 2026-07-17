import React, { useEffect, useState } from 'react';

import AppFooter from './common/AppFooter';
import CalendarEvents from './CalendarEvents';
import CalendarHeader from './CalendarHeader';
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
  // Id of a search result to auto-open on the main screen once its day's
  // events are loaded. CalendarEvents/CalendarListSection remounts fresh
  // every time search closes (it's swapped out, not overlaid), so this can't
  // live as that component's own state.
  const [pendingOpenEventId, setPendingOpenEventId] = useState(null);

  const handleCloseSearch = (eventId) => {
    setIsSearchPageOpen(false);
    if (eventId) setPendingOpenEventId(eventId);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.keyCode === 75)) {
        e.preventDefault();
        setIsSearchPageOpen((prev) => !prev);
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
        onOpenSearch={() => setIsSearchPageOpen(true)}
        pendingOpenEventId={pendingOpenEventId}
        onPendingEventOpened={() => setPendingOpenEventId(null)}
      />
      <AppFooter />
    </div>
  );
};

export default CalendarApp;
