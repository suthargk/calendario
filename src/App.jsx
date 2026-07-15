import { createContext, useEffect, useState } from "react";

import { connect } from "react-redux";

import CalendarApp from "./components";
import Login from "./components/Auth/Login";
import AppLoader from "./components/common/AppLoader";
import CalendarNetworkPopup from "./components/common/CalendarNetworkPopup";
import { useTranslation } from "./i18n";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH } from "./store/actions";
import {
  fetchCalendarList,
  fetchEvents,
  fetchHolidays,
  fetchUserProfile,
} from "./store/services";
import {
  fetchOutlookCalendarList,
  fetchOutlookUserProfile,
} from "./store/services/outlook";
import { checkAuthStatus } from "./store/services/googleAuth";
import { checkAuthStatus as checkOutlookAuthStatus } from "./store/services/outlookAuth";

export const AccentColorContext = createContext({});

// Set by the background worker on the side panel's path (see applyOpenMode in
// background.js). The popup keeps its fixed 350x600 size; the side panel is
// user-resizable, so there the app fills the viewport instead.
const isSidePanelView =
  new URLSearchParams(window.location.search).get("view") === "sidepanel";

function App({ isUserSignedIn, dispatch }) {
  const { t } = useTranslation();
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(true);
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(true);
  const [accentColor, setAccentColor] = useState(
    () => localStorage.getItem("accent_color") || "blue",
  );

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

    if (isAnySignedIn) {
      fetchEvents({ setIsEventSectionLoading });
    }

    setIsAppLoading(false);
  };

  useEffect(() => {
    getAuth();
  }, []);

  return (
    <div
      className={`app bg-white relative shadow overflow-hidden p-[13px] dark:bg-slate-900 dark:text-slate-50 flex flex-col ${
        isSidePanelView
          ? "h-screen w-full min-w-0 max-w-[500px]"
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
    isUserSignedIn: state.user.isSignedIn || state.outlookUser.isSignedIn,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(App);
