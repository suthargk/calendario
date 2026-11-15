import React, { useCallback, useEffect, useRef, useState } from "react";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import { useTranslation } from "../../i18n";
import Tab from "../CalendarEvents/CalendarTabSection/Tab";
import AccountDetail from "./AccountDetail";
import Appearance from "./Appearance";
import Integrations from "./Integrations";
import ProviderAccounts from "./ProviderAccounts";

const TABS = [
  {
    id: 1,
    label: "Appearance",
    labelKey: "appearance",
  },
  // {
  //   id: 2,
  //   label: "Account Settings",
  // },
  {
    id: 3,
    label: "Integrations",
    labelKey: "integrations",
  },
];

// The page push's curve: quick to start, long gentle settle (iOS-like).
const PUSH_EASE = [0.32, 0.72, 0, 1];

// `onReturn`, when given, means Settings was opened from somewhere it should
// return to (search's filter sheet): closing it — the close button on any
// page, or Escape on the main screen — goes back there instead.
const Setting = ({ setIsSettingPageOpen, initialTab = "Appearance", onReturn }) => {
  const { t } = useTranslation();
  const [tabActive, setTabActive] = useState(initialTab);
  // Where in the Integrations drill-down the user is: null for the
  // settings list itself, { provider } for a provider's accounts page, or
  // { provider, accountId } for one account's page.
  const [route, setRoute] = useState(null);
  const depth = route ? (route.accountId ? 2 : 1) : 0;
  // Which way the page that's coming in slides — from the right going
  // deeper, from the left coming back.
  const [direction, setDirection] = useState(1);

  const closeSettings = useCallback(
    () => (onReturn ? onReturn() : setIsSettingPageOpen(false)),
    [onReturn, setIsSettingPageOpen],
  );

  const navigate = (next) => {
    const nextDepth = next ? (next.accountId ? 2 : 1) : 0;
    setDirection(nextDepth >= depth ? 1 : -1);
    setRoute(next);
  };
  const goBack = () => navigate(route?.accountId ? { provider: route.provider } : null);

  const tabSection = {
    Appearance: <Appearance key="Appearance" />,
    Integrations: (
      <Integrations key="Integrations" onOpenProvider={(provider) => navigate({ provider })} />
    ),
  };

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  // Escape backs out one level at a time: an opened account first, then its
  // provider's page, then the settings page itself.
  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;
  useEffect(() => {
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (route) {
        goBackRef.current();
      } else {
        closeSettings();
      }
    };
    window.addEventListener("keydown", onEscape);

    return () => {
      window.removeEventListener("keydown", onEscape);
    };
  }, [route, closeSettings]);

  const settingsList = (
    // A column: the title and tabs, then the tab's scroll area taking exactly
    // the space left (it used to be a fixed 92% of the whole page, which ran
    // past the bottom of the window and clipped the end of a tab).
    <div className="w-full h-full flex flex-col">
      <div className="relative shrink-0">
        <h2 className="flex flex-col mb-3">
          <span className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
            {t("settings")}
          </span>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            {t("settingsSubtitle")}
          </span>
        </h2>
        <div
          onClick={closeSettings}
          className="absolute top-0 right-0 flex h-7 w-7 items-center justify-center rounded-full cursor-pointer transition-colors bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:bg-[#1c2230] dark:text-[#a3abbd] dark:hover:bg-[#262d3b] dark:hover:text-white"
        >
          <CloseSolidIcon className="w-4 h-4" />
        </div>
        <div className="w-full p-[3px]  h-8 bg-gray-50 mx-auto rounded-lg shadow-inner flex dark:bg-slate-700">
          {TABS.map((tab) => {
            return (
              <Tab
                key={tab.id}
                id={tab.id}
                label={t(tab.labelKey)}
                value={tab.label}
                className="px-5"
                handleTab={handleTab}
                tabActive={tabActive}
                layoutId="settings"
              />
            );
          })}
        </div>
      </div>

      {/* tabIndex={-1}: Chrome auto-adds a scrollable region like this to
          the Tab sequence (so it can be arrow-key-scrolled once clicked),
          which shows the browser's plain default outline — a big blue box
          around the whole panel that doesn't match the accent-colored focus
          ring the rest of the app uses, and is a confusing stop since every
          actual control inside is already independently focusable. Opting
          out of sequential Tab order removes that stray box from the Tab
          flow; the div stays click-focusable so scrolling via arrow keys
          after a click still works, and focus:outline-none suppresses that
          same default outline when a click lands on empty space here rather
          than one of the focusable controls inside.

          [overflow-anchor:none]: without it, Chrome's scroll anchoring can
          silently re-adjust this container's scrollTop whenever a
          descendant's rendered size changes slightly (even off-screen,
          e.g. a toggled switch or a conditionally-rendered element nearby)
          — visible as the whole settings list unexpectedly jumping/scrolling
          on its own. Disabling it trades that automatic compensation (meant
          for things like images loading in above the viewport) for scroll
          position staying exactly where the user left it. */}
      <div
        className="flex-1 min-h-0 overflow-y-auto pb-2 focus:outline-none [overflow-anchor:none]"
        tabIndex={-1}
      >
        {/* initial={false}: the list remounts on the way back from a
            provider's page, and its tab content shouldn't replay its own
            entrance on top of the page sliding in — that's only for
            switching tabs. */}
        <AnimatePresence initial={false} mode="wait">
          {tabSection[tabActive]}
        </AnimatePresence>
      </div>
    </div>
  );

  // A native-style push: going deeper, the next page slides in over the
  // current one from the right edge while that one drifts a little left and
  // dims; going back reverses it, the top page sliding off to the right.
  // Both pages move at once (no "wait"), so each is absolutely placed with
  // an opaque background to cover the other mid-slide, and the one on top
  // is the deeper page either way. initial={false} keeps the very first
  // render (opening Settings itself) from animating here as well. Variants
  // resolve against AnimatePresence's `custom`, so the page on its way out
  // moves with the current direction (its own props are frozen from its
  // last render, before `direction` changed).
  const pageMotion = {
    custom: direction,
    variants: {
      enter: (dir) =>
        dir > 0 ? { x: "100%", opacity: 1, zIndex: 2 } : { x: "-25%", opacity: 0.6, zIndex: 0 },
      center: { x: 0, opacity: 1, zIndex: 1 },
      exit: (dir) =>
        dir > 0 ? { x: "-25%", opacity: 0.6, zIndex: 0 } : { x: "100%", opacity: 1, zIndex: 2 },
    },
    initial: "enter",
    animate: "center",
    exit: "exit",
    transition: { duration: 0.32, ease: PUSH_EASE },
    className: "absolute inset-0 bg-white dark:bg-slate-900",
  };

  let page;
  if (route?.accountId) {
    page = (
      <motion.div key={`account-${route.provider}-${route.accountId}`} {...pageMotion}>
        <AccountDetail
          provider={route.provider}
          accountId={route.accountId}
          onBack={goBack}
          onClose={closeSettings}
        />
      </motion.div>
    );
  } else if (route) {
    page = (
      <motion.div key={`provider-${route.provider}`} {...pageMotion}>
        <ProviderAccounts
          provider={route.provider}
          onBack={goBack}
          onClose={closeSettings}
          onOpenAccount={(accountId) => navigate({ provider: route.provider, accountId })}
        />
      </motion.div>
    );
  } else {
    page = (
      <motion.div key="list" {...pageMotion}>
        {settingsList}
      </motion.div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* The page itself slides in from the right (where the gear that opens
          it is) and fades up; the inner pages below skip their own first-render
          animation, so this is the only motion on open. */}
      <motion.div
        initial={{ x: 28, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="relative h-full w-full overflow-hidden"
      >
        <AnimatePresence initial={false} custom={direction}>
          {page}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
};

export default Setting;
