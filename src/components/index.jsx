import React, { useState } from 'react';

import AppFooter from './common/AppFooter';
import CalendarEvents from './CalendarEvents';
import CalendarHeader from './CalendarHeader';
import MinimalisticCalendar from './MinimalisticCalendar';
import Setting from './Setting';

const CalendarApp = ({
  isEventSectionLoading,
  isHolidaySectionLoading,
  setIsHolidaySectionLoading,
  setIsEventSectionLoading,
  setIsAppLoading
}) => {
  const [reset, setReset] = useState(Math.random());
  const [isSettingPageOpen, setIsSettingPageOpen] = useState(false);

  if (isSettingPageOpen) {
    return <Setting setIsSettingPageOpen={setIsSettingPageOpen} setIsAppLoading={setIsAppLoading} />;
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
      />
      <AppFooter />
    </div>
  );
};

export default CalendarApp;
