import React from 'react';

import HolidayIcon from '../../../assets/icons/HolidayIcon';
import MeetingIcon from '../../../assets/icons/MeetingIcon';
import { useTranslation } from '../../../i18n';
import Tab from './Tab';

const CalendarTabSectionTop = ({ tabActive, handleTab }) => {
  const { t } = useTranslation();

  return (
    <div
      style={{
        margin: "0px -12.8px",
      }}
    >
      <div className="w-[90%] p-[3px] h-8 mx-auto rounded-lg shadow-inner flex bg-gray-50 dark:bg-slate-700">
        <Tab
          icon={<MeetingIcon width={18} height={18} />}
          label={t("meetings")}
          value="Meetings"
          tabActive={tabActive}
          handleTab={handleTab}
        />
        <Tab
          icon={<HolidayIcon width={18} height={18} />}
          label={t("holidays")}
          value="Holidays"
          tabActive={tabActive}
          handleTab={handleTab}
        />
      </div>
    </div>
  );
};

export default CalendarTabSectionTop;
