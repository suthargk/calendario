import React, { useEffect, useRef, useState } from "react";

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

const Setting = ({ setIsSettingPageOpen }) => {
  const { t } = useTranslation();
  const [tabActive, setTabActive] = useState("Appearance");
  // Where in the Integrations drill-down the user is: null for the
  // settings list itself, { provider } for a provider's accounts page, or
  // { provider, accountId } for one account's page.
  const [route, setRoute] = useState(null);
  const depth = route ? (route.accountId ? 2 : 1) : 0;
  // Which way the page that's coming in slides — from the right going
  // deeper, from the left coming back.
  const [direction, setDirection] = useState(1);

  const navigate = (next) => {
    const nextDepth = next ? (next.accountId ? 2 : 1) : 0;
    setDirection(nextDepth >= depth ? 1 : -1);
    setRoute(next);
  };
  const goBack = () => navigate(route?.accountId ? { provider: route.provider } : null);

  const tabSection = {
    Appearance: <Appearance />,
    Integrations: (
      <Integrations onOpenProvider={(provider) => navigate({ provider })} />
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
      if (route) {
        goBackRef.current();
      } else {
        setIsSettingPageOpen(false);
      }
    };
    window.addEventListener("keydown", onEscape);

    return () => {
      window.removeEventListener("keydown", onEscape);
    };
  }, [route, setIsSettingPageOpen]);

  const settingsList = (
    <div className="w-full h-full">
      <div className="relative">
        <h2 className="flex flex-col mb-3">
          <span className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
            {t("settings")}
          </span>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            {t("settingsSubtitle")}
          </span>
        </h2>
        <div
          onClick={() => setIsSettingPageOpen(false)}
          className="absolute top-0 right-0 p-[3px] cursor-pointer text-gray-400 dark:text-slate-400  border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg"
        >
          <CloseSolidIcon className="w-5 h-5 " />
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
        className="h-[92%] overflow-y-auto pb-10 focus:outline-none [overflow-anchor:none]"
        tabIndex={-1}
      >
        {tabSection[tabActive]}
      </div>
    </div>
  );

  // Going deeper slides the next page in from the right and going back
  // slides the previous one in from the left. "wait" plays the outgoing
  // page's exit first, so the two never overlap; initial={false} keeps the
  // very first render (opening Settings itself) from animating here as well.
  // Variants resolved against AnimatePresence's `custom`, so the page on
  // its way out slides the same way as the one coming in (its own props are
  // frozen from its last render, before `direction` changed).
  const pageMotion = {
    custom: direction,
    variants: {
      enter: (dir) => ({ x: 32 * dir, opacity: 0 }),
      center: { x: 0, opacity: 1 },
      exit: (dir) => ({ x: -32 * dir, opacity: 0 }),
    },
    initial: "enter",
    animate: "center",
    exit: "exit",
    transition: { duration: 0.18, ease: "easeOut" },
    className: "w-full h-full overflow-x-clip",
  };

  let page;
  if (route?.accountId) {
    page = (
      <motion.div key={`account-${route.provider}-${route.accountId}`} {...pageMotion}>
        <AccountDetail
          provider={route.provider}
          accountId={route.accountId}
          onBack={goBack}
          onClose={() => setIsSettingPageOpen(false)}
        />
      </motion.div>
    );
  } else if (route) {
    page = (
      <motion.div key={`provider-${route.provider}`} {...pageMotion}>
        <ProviderAccounts
          provider={route.provider}
          onBack={goBack}
          onClose={() => setIsSettingPageOpen(false)}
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
        className="h-full w-full overflow-x-clip"
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          {page}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
};

export default Setting;
