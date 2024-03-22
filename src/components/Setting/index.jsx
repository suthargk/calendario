import React, { useState } from 'react';

import CloseSolidIcon from '../../assets/icons/CloseSolidIcon';
import Tab from '../CalendarEvents/CalendarTabSection/Tab';
import Appearance from './Appearance';
import Integrations from './Integrations';

const TABS = [
  {
    id: 1,
    label: "Appearance",
  },
  // {
  //   id: 2,
  //   label: "Account Settings",
  // },
  {
    id: 3,
    label: "Integrations",
  },
];

const Setting = ({ setIsSettingPageOpen, setIsAppLoading }) => {
  const [tabActive, setTabActive] = useState("Appearance");

  const tabSection = {
    Appearance: <Appearance />,
    Integrations: <Integrations setIsAppLoading={setIsAppLoading} />,
  };

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  return (
    <div className="w-full ">
      <div className="relative">
        <h2 className="flex flex-col mb-3">
          <span className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
            Settings
          </span>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            Tailor your calendar experience with ease.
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
                label={tab.label}
                className="px-5"
                handleTab={handleTab}
                tabActive={tabActive}
                layoutId="settings"
              />
            );
          })}
        </div>
      </div>

      <div>{tabSection[tabActive]}</div>
    </div>
  );
};

export default Setting;
