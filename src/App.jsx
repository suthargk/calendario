import { createContext, useEffect, useRef, useState } from "react";

import { connect } from "react-redux";

import CalendarApp from "./components";
import Login from "./components/Auth/Login";
import AppLoader from "./components/common/AppLoader";
import CalendarNetworkPopup from "./components/common/CalendarNetworkPopup";
import { useTranslation } from "./i18n";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "./store/actions";
import {
  fetchCalendarList,
  fetchEvents,
  fetchHolidays,
  fetchUserProfile,
} from "./store/services";
import { fetchEventsAPI, fetchHolidayAPI } from "./store/services/utils";
import {
  fetchOutlookCalendarList,
  fetchOutlookUserProfile,
} from "./store/services/outlook";
import { fetchZoomUserProfile } from "./store/services/zoom";
import { checkAuthStatus } from "./store/services/googleAuth";
import { checkAuthStatus as checkOutlookAuthStatus } from "./store/services/outlookAuth";
import { checkAuthStatus as checkZoomAuthStatus } from "./store/services/zoomAuth";

export const AccentColorContext = createContext({});

// Set by the background worker on the side panel's path (see applyOpenMode in
// background.js). The popup keeps its fixed 350x600 size; the side panel is
// user-resizable, so there the app fills the viewport instead.
const isSidePanelView =
  new URLSearchParams(window.location.search).get("view") === "sidepanel";

function App({ isUserSignedIn, isGoogleSignedIn, currentFullDate, dispatch }) {
  const { t } = useTranslation();
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(true);
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(true);
  const [accentColor, setAccentColor] = useState(
    () => localStorage.getItem("accent_color") || "blue",
  );
  // The side panel shares the browser window with the underlying page, so
  // opening it doesn't move input focus the way a popup's own window does
  // natively — without this, keydown listeners here (e.g. CalendarApp's
  // Cmd/Ctrl+K search shortcut) never fire because the page still holds
  // focus. tabIndex={-1} + focus() keeps it out of the Tab order otherwise.
  const sidePanelRootRef = useRef(null);

  useEffect(() => {
    if (isSidePanelView) sidePanelRootRef.current?.focus({ preventScroll: true });
  }, []);

  // Lets the background worker know this window's side panel is open (and,
  // via the port's disconnect, when it closes) so the page launcher's icon
  // can toggle it closed on a second click — see the port connection this
  // pairs with in background.js. Keyed by windowId in the port name since a
  // side panel is a per-window surface, not a per-tab one; window.getCurrent
  // still resolves correctly from a side panel (unlike tabs.getCurrent,
  // which only works inside an actual tab).
  useEffect(() => {
    if (!isSidePanelView || typeof chrome === "undefined" || !chrome.windows) return;

    let port;
    let reconnectTimer;
    let cancelled = false;

    const connect = async () => {
      if (cancelled) return;
      try {
        const { id: windowId } = await chrome.windows.getCurrent();
        if (cancelled) return;
        port = chrome.runtime.connect({ name: `calendario_sidepanel_${windowId}` });
        port.onMessage.addListener((message) => {
          // The launcher's toggle-close: chrome.sidePanel has no close(),
          // and setOptions({enabled: false}) from the worker is unreliable
          // at actually closing an open panel — but the panel closing
          // *itself* always works. See the matching postMessage in
          // background.js's CALENDARIO_OPEN_SIDE_PANEL handler.
          if (message?.type === "CALENDARIO_CLOSE_SIDE_PANEL") window.close();
        });
        port.onDisconnect.addListener(() => {
          // The service worker is ephemeral (MV3 tears it down after a bit
          // of idle time, or between alarm ticks) and can restart with no
          // memory of this panel being open, even though it still visibly
          // is — that's what disconnected this port. Reconnect so the
          // (fresh) worker re-registers this window, instead of leaving the
          // launcher's open/close toggle permanently thinking it's closed.
          if (!cancelled) reconnectTimer = setTimeout(connect, 300);
        });
      } catch (error) {
        console.error("Calendario: failed to register side panel port", error);
      }
    };

    connect();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      port?.disconnect();
    };
  }, []);

  const getAuth = async () => {
    let isAnySignedIn = false;

    try {
      const { isSignedIn, accessToken } = await checkAuthStatus();

      dispatch({
        type: SET_USER_AUTH,
        payload: {
          isSignedIn,
          access_token: accessToken,
        },
      });

      if (isSignedIn && accessToken) {
        isAnySignedIn = true;
        fetchHolidays({ setIsHolidaySectionLoading });
        fetchUserProfile(accessToken);
        try {
          // Must resolve before fetchEvents below: it reconciles the
          // persisted enabled-calendar-ids with Redux, which starts every
          // reload empty. Without this, fetchEvents falls back to "primary"
          // only, even though a secondary calendar is enabled in storage.
          await fetchCalendarList();
        } catch (error) {
          console.error("Error fetching Google calendar list:", error);
        }
      } else {
        // Holidays are Google-only — if Google isn't connected, nothing will
        // ever call fetchHolidays to clear this flag, which would otherwise
        // leave the skeleton stuck forever (it renders while
        // isEventSectionLoading OR isHolidaySectionLoading is true).
        setIsHolidaySectionLoading(false);
      }
    } catch (error) {
      console.error("Error checking Google auth status:", error);
      dispatch({
        type: SET_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
      setIsHolidaySectionLoading(false);
    }

    try {
      const { isSignedIn, accessToken } = await checkOutlookAuthStatus();

      dispatch({
        type: SET_OUTLOOK_USER_AUTH,
        payload: {
          isSignedIn,
          access_token: accessToken,
        },
      });

      if (isSignedIn && accessToken) {
        isAnySignedIn = true;
        // Must resolve before fetchEvents below: normalizing Outlook events
        // marks an attendee as "self" by comparing emails against this
        // profile, since Graph (unlike Google) doesn't flag it server-side.
        await fetchOutlookUserProfile(accessToken);
        try {
          // Same reconciliation as the Google branch above, for the
          // Outlook enabled-calendar-ids slice.
          await fetchOutlookCalendarList();
        } catch (error) {
          console.error("Error fetching Outlook calendar list:", error);
        }
      }
    } catch (error) {
      console.error("Error checking Outlook auth status:", error);
      dispatch({
        type: SET_OUTLOOK_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
    }

    try {
      const { isSignedIn, accessToken } = await checkZoomAuthStatus();

      dispatch({
        type: SET_ZOOM_USER_AUTH,
        payload: { isSignedIn, access_token: accessToken },
      });

      if (isSignedIn && accessToken) {
        isAnySignedIn = true;
        await fetchZoomUserProfile(accessToken);
      }
    } catch (error) {
      console.error("Error checking Zoom auth status:", error);
      dispatch({
        type: SET_ZOOM_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
    }

    if (isAnySignedIn) {
      fetchEvents({ setIsEventSectionLoading });
    }

    setIsAppLoading(false);
  };

  useEffect(() => {
    getAuth();
  }, []);

  // background.js polls the Calendar APIs every minute to keep the toolbar
  // badge fresh, but that's a completely separate fetch from the popup's own
  // Redux store — previously the visible event list only ever refreshed on
  // mount or a manual action, so edits made elsewhere (another tab, another
  // device) sat stale until the popup was closed and reopened. It pings this
  // message on every tick; the popup can't just take its fetched events
  // (that fetch is scoped to today with a couple of trimmed fields, purely
  // for the badge) so it re-runs its own full fetch for whatever month is
  // currently on screen instead. A no-op in place of
  // setIsEventSectionLoading keeps this silent — the real setter would flip
  // the list to its loading skeleton every minute even though nothing may
  // have changed.
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.onMessage) return;
    if (!isUserSignedIn) return;

    const onMessage = (message) => {
      if (message?.type !== "CALENDARIO_POLL_TICK") return;

      fetchEventsAPI(currentFullDate.year, currentFullDate.month, () => {});
      if (isGoogleSignedIn) {
        fetchHolidayAPI(currentFullDate.year, currentFullDate.month, () => {});
      }
    };

    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [isUserSignedIn, isGoogleSignedIn, currentFullDate.year, currentFullDate.month]);

  return (
    <div
      ref={isSidePanelView ? sidePanelRootRef : undefined}
      tabIndex={isSidePanelView ? -1 : undefined}
      className={`app bg-white relative shadow overflow-hidden p-[13px] dark:bg-slate-900 dark:text-slate-50 flex flex-col ${
        isSidePanelView
          ? "h-screen w-full min-w-0 max-w-[500px] focus:outline-none"
          : "h-[600px] w-[350px]"
      }`}
    >
      <CalendarNetworkPopup />

      <div className="flex-1 min-h-0 flex flex-col">
        {isAppLoading ? (
          <AppLoader
            title={t("settingThingsUp")}
            description={t("checkingSignInStatus")}
          />
        ) : !isUserSignedIn ? (
          <Login
            dispatch={dispatch}
            setIsHolidaySectionLoading={setIsHolidaySectionLoading}
            setIsEventSectionLoading={setIsEventSectionLoading}
          />
        ) : (
          <AccentColorContext.Provider value={{ accentColor, setAccentColor }}>
            <CalendarApp
              isEventSectionLoading={isEventSectionLoading}
              isHolidaySectionLoading={isHolidaySectionLoading}
              setIsHolidaySectionLoading={setIsHolidaySectionLoading}
              setIsEventSectionLoading={setIsEventSectionLoading}
            />
          </AccentColorContext.Provider>
        )}
      </div>
    </div>
  );
}

const mapStateToProps = (state) => {
  return {
    isUserSignedIn:
      state.user.isSignedIn || state.outlookUser.isSignedIn || state.zoomUser.isSignedIn,
    isGoogleSignedIn: state.user.isSignedIn,
    currentFullDate: state.calendar,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(App);
