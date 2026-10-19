import { createContext, useLayoutEffect, useState } from "react";

import { connect } from "react-redux";

import { isSidePanelView } from "./appParts/sidePanelView";
import useAuthBootstrap from "./appParts/useAuthBootstrap";
import usePollTickRefresh from "./appParts/usePollTickRefresh";
import useSidePanelPort from "./appParts/useSidePanelPort";
import CalendarApp from "./components";
import Login from "./components/Auth/Login";
import AppLoader from "./components/common/AppLoader";
import CalendarNetworkPopup from "./components/common/CalendarNetworkPopup";
import { useTranslation } from "./i18n";
import { selectIsAnyAccountConnected, selectIsProviderConnected } from "./store/selectors";

export const AccentColorContext = createContext({});

function App({ isUserSignedIn, isGoogleSignedIn, currentFullDate, dispatch }) {
  const { t } = useTranslation();
  const [accentColor, setAccentColor] = useState(
    () => localStorage.getItem("accent_color") || "blue",
  );

  const sidePanelRootRef = useSidePanelPort();

  const {
    isAppLoading,
    isEventSectionLoading,
    isHolidaySectionLoading,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  } = useAuthBootstrap();

  usePollTickRefresh({ isUserSignedIn, isGoogleSignedIn, currentFullDate });

  // Popovers, toasts and overlays portal into `.app` (this div), looked up
  // during their own render — so it has to be in the DOM before they are.
  // That used to come for free from the loader rendering first; now the
  // calendar can render straight away from the store snapshot. A layout
  // effect re-renders before the browser paints, so nothing flashes.
  const [isShellMounted, setIsShellMounted] = useState(false);
  useLayoutEffect(() => setIsShellMounted(true), []);

  return (
    <div
      ref={isSidePanelView ? sidePanelRootRef : undefined}
      tabIndex={isSidePanelView ? -1 : undefined}
      className={`app bg-white relative overflow-hidden p-[13px] dark:bg-slate-900 dark:text-slate-50 flex flex-col ${
        isSidePanelView
          ? "h-screen w-full min-w-0 max-w-[500px] focus:outline-none"
          : "h-[600px] w-[350px]"
      }`}
    >
      <CalendarNetworkPopup />

      <div className="flex-1 min-h-0 flex flex-col">
        {!isShellMounted ? null : isAppLoading ? (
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
    isUserSignedIn: selectIsAnyAccountConnected(state),
    isGoogleSignedIn: selectIsProviderConnected(state, "google"),
    currentFullDate: state.calendar,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(App);
