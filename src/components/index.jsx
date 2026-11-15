import React, { useEffect, useRef, useState } from 'react';

import dayjs from 'dayjs';
import { useDispatch, useSelector } from 'react-redux';

import useOpenEventRequest from '../appParts/useOpenEventRequest';
import usePendingAppRequest, { quickAddPrefill } from '../appParts/usePendingAppRequest';
import { getAiSettings, isAiConfigured } from '../store/services/ai/aiSettings';
import { selectHasCalendarAccount } from '../store/selectors';
import { fill } from './CreateEvent/repeatLabels';
import { OPEN_CREATE_EVENT } from './CreateEvent/createEventEvents';
import { openAsk } from './AskAI/askEvents';
import { useTranslation } from '../i18n';
import { SET_CALENDAR_DATE } from '../store/actions';

import AskHost from './AskAI/AskHost';
import AppFooter from './common/AppFooter';
import FirstRunGuide from './common/FirstRunGuide';
import HolidaysSheet from './Holidays/HolidaysSheet';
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
  // Which Settings tab to land on — Integrations when search's "Connect
  // another calendar" opens it, Appearance otherwise.
  const [settingsInitialTab, setSettingsInitialTab] = useState("Appearance");
  const [isSearchPageOpen, setIsSearchPageOpen] = useState(false);
  // The search page as it was when its filter sheet sent the user to
  // Settings ("Connect another calendar"): its query, calendar selection and
  // open filter tab. While set, closing Settings reopens search exactly like
  // that; any other way of opening search drops it.
  const [searchSnapshot, setSearchSnapshot] = useState(null);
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

  // Text sent from the right-click menu or the address bar: to Ask when an
  // AI is set up, otherwise into a new event. Waits for the calendar
  // accounts, which the create sheet needs, on a popup that just opened.
  const { t } = useTranslation();
  const hasCalendarAccount = useSelector(selectHasCalendarAccount);
  const [quickAdd, setQuickAdd] = useState(null);
  usePendingAppRequest((request) => {
    if (request.type === "quick_add" && request.text) setQuickAdd(request);
  });
  useEffect(() => {
    if (!quickAdd || !hasCalendarAccount) return;
    setQuickAdd(null);
    setIsSearchPageOpen(false);
    setIsSettingPageOpen(false);
    setSearchSnapshot(null);
    getAiSettings().then((settings) => {
      if (isAiConfigured(settings)) {
        openAsk({ text: quickAdd.source === "selection" ? fill(t("quickAddAskPrefix"), { text: quickAdd.text }) : quickAdd.text });
      } else {
        window.dispatchEvent(new CustomEvent(OPEN_CREATE_EVENT, { detail: { prefill: quickAddPrefill(quickAdd) } }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickAdd, hasCalendarAccount]);

  // Back to the main screen from Search or Settings (Ask's "Edit details"
  // needs the create sheet, which lives there).
  const handleShowMain = () => {
    setIsSearchPageOpen(false);
    setIsSettingPageOpen(false);
    setSearchSnapshot(null);
  };

  // Ask's "open the dentist appointment": the same landing as a reminder's
  // Open event.
  const handleOpenEventFromAsk = (event) => {
    const target = dayjs(event.start?.dateTime || event.start?.date);
    handleShowMain();
    dispatch({ type: SET_CALENDAR_DATE, payload: target });
    setTabActive("Meetings");
    setPendingOpenEventId(event.id);
  };

  const handleOpenSettingsFromAsk = (tab) => {
    setSettingsInitialTab(tab);
    setSearchSnapshot(null);
    setIsSearchPageOpen(false);
    setIsSettingPageOpen(true);
  };

  const handleOpenSearch = (query) => {
    setSearchSnapshot(null);
    setSearchInitialQuery(query || "");
    setIsSearchPageOpen(true);
  };

  const handleCloseSearch = (eventId) => {
    setIsSearchPageOpen(false);
    setSearchSnapshot(null);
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
          if (!prev) {
            setSearchInitialQuery("");
            setSearchSnapshot(null);
          }
          return !prev;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Ask lives beside every page (main, Search, Settings) so a conversation
  // survives the trips its own actions make, and ⌘J works everywhere.
  const askHost = (
    <AskHost
      onOpenSearch={handleOpenSearch}
      onOpenSettings={handleOpenSettingsFromAsk}
      onOpenEvent={handleOpenEventFromAsk}
      onShowMain={handleShowMain}
      setTabActive={setTabActive}
    />
  );

  // Ask is always the second child of the same fragment, so React keeps one
  // instance (and its conversation) across page switches.
  let page;
  if (isSearchPageOpen) {
    page = (
      <SearchPage
        onClose={handleCloseSearch}
        onOpenSettings={(tab, snapshot) => {
          setSettingsInitialTab(tab);
          setSearchSnapshot(snapshot || null);
          setIsSearchPageOpen(false);
          setIsSettingPageOpen(true);
        }}
        initialQuery={
          searchSnapshot ? searchSnapshot.query : searchInitialQuery
        }
        restoreState={searchSnapshot}
        setIsEventSectionLoading={setIsEventSectionLoading}
        setIsHolidaySectionLoading={setIsHolidaySectionLoading}
      />
    );
  } else if (isSettingPageOpen) {
    page = (
      <Setting
        initialTab={settingsInitialTab}
        setIsSettingPageOpen={(isOpen) => {
          setIsSettingPageOpen(isOpen);
          if (!isOpen) {
            setSettingsInitialTab("Appearance");
            setSearchSnapshot(null);
          }
        }}
        onReturn={
          searchSnapshot
            ? () => {
                setIsSettingPageOpen(false);
                setSettingsInitialTab("Appearance");
                setIsSearchPageOpen(true);
              }
            : undefined
        }
      />
    );
  } else {
    page = (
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
        <FirstRunGuide ready={hasCalendarAccount && !isEventSectionLoading} />
        <HolidaysSheet />
        <AppFooter isTasksTab={tabActive === "Tasks"} />
        <CreateEventHost
          setIsEventSectionLoading={setIsEventSectionLoading}
          setIsHolidaySectionLoading={setIsHolidaySectionLoading}
        />
        <TaskDetailHost />
      </div>
    );
  }

  return (
    <>
      {page}
      {askHost}
    </>
  );
};

export default CalendarApp;
