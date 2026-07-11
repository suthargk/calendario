import React, { useState } from "react";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import { useTranslation } from "../../i18n";
import Tab from "../CalendarEvents/CalendarTabSection/Tab";
import AccountDetail from "./AccountDetail";
import Appearance from "./Appearance";
import Integrations from "./Integrations";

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

const Setting = ({ setIsSettingPageOpen, setIsAppLoading }) => {
  const { t } = useTranslation();
  const [tabActive, setTabActive] = useState("Appearance");
  const [openAccountProvider, setOpenAccountProvider] = useState(null);

  const tabSection = {
    Appearance: <Appearance />,
    Integrations: (
      <Integrations
        setIsAppLoading={setIsAppLoading}
        onOpenAccountDetail={(provider) => setOpenAccountProvider(provider)}
      />
    ),
  };

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  if (openAccountProvider) {
    return (
      <AccountDetail
        provider={openAccountProvider}
        onBack={() => setOpenAccountProvider(null)}
        onClose={() => setIsSettingPageOpen(false)}
        setIsAppLoading={setIsAppLoading}
      />
    );
  }

  return (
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
          className="absolute top-0 right-0 p-[3px] cursor-pointer text-gray-400 dark:text-slate-500  border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg"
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

      <div className="h-[92%] overflow-y-auto pb-10">
        {tabSection[tabActive]}
      </div>
    </div>
  );
};

export default Setting;
