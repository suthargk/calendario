import React, { useState } from 'react';

import Tab from '../CalendarEvents/CalendarTabSection/Tab';
import Appearance from './Appearance';
import Integrations from './Integrations';

const TABS = [
  {
    id: 1,
    label: "Appearance",
  },
  {
    id: 2,
    label: "Account Settings",
  },
  {
    id: 3,
    label: "Integrations",
  },
];

const tabSection = {
  Appearance: <Appearance />,
  Integrations: <Integrations />,
};

const Setting = () => {
  const [tabActive, setTabActive] = useState("Appearance");

  const handleTab = (tabName) => {
    setTabActive(tabName);
  };

  return (
    <div className="w-full">
      <div className="-mx-[12.8px]">
        <div className="w-full px-4 pb-[0.8px] border-b border-gray-200 flex dark:border-slate-700 overflow-x-scroll">
          {TABS.map((tab) => {
            return (
              <Tab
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
