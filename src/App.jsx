import { createContext, useEffect, useState } from "react";

import { connect } from "react-redux";

import CalendarApp from "./components";
import Login from "./components/Auth/Login";
import AppLoader from "./components/common/AppLoader";
import CalendarNetworkPopup from "./components/common/CalendarNetworkPopup";
import { useTranslation } from "./i18n";
import { SET_USER_AUTH } from "./store/actions";
import { fetchEvents, fetchHolidays, fetchUserProfile } from "./store/services";
import { checkAuthStatus } from "./store/services/googleAuth";

export const AccentColorContext = createContext({});

function App({ isUserSignedIn, dispatch }) {
  const { t } = useTranslation();
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(true);
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(true);
  const [accentColor, setAccentColor] = useState(
    () => localStorage.getItem("accent_color") || "blue",
  );

  const getAuth = async () => {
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
        fetchEvents({ setIsEventSectionLoading });
        fetchHolidays({ setIsHolidaySectionLoading });
        fetchUserProfile(accessToken);
      }
    } catch (error) {
      console.error("Error checking auth status:", error);
      dispatch({
        type: SET_USER_AUTH,
        payload: {
          isSignedIn: false,
          access_token: null,
        },
      });
    } finally {
      setIsAppLoading(false);
    }
  };

  useEffect(() => {
    getAuth();
  }, []);

  return (
    <div className="app bg-white relative rounded-2xl shadow overflow-hidden h-[600px] p-[13px] w-[350px] dark:bg-slate-900 dark:text-slate-50 flex flex-col">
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
              setIsAppLoading={setIsAppLoading}
            />
          </AccentColorContext.Provider>
        )}
      </div>
    </div>
  );
}

const mapStateToProps = (state) => {
  return {
    isUserSignedIn: state.user.isSignedIn,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(App);
