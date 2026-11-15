import React from 'react';

import { useSelector } from 'react-redux';

import ChartIcon from '../../../assets/icons/ChartIcon';
import MeetingIcon from '../../../assets/icons/MeetingIcon';
import TaskIcon from '../../../assets/icons/TaskIcon';
import { useTranslation } from '../../../i18n';
import { selectOpenTaskCount } from '../../../store/selectors';
import Tab from './Tab';

// Meetings / Tasks / Insights. Tasks only appears with a Google or Outlook
// account connected, its badge counting the open tasks. Holidays show at the
// top of the Meetings day (see CalendarEventCardsList).
const CalendarTabSectionTop = ({ tabActive, handleTab, showTasks = false }) => {
  const { t } = useTranslation();
  const openTasks = useSelector(selectOpenTaskCount);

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
        {showTasks && (
          <Tab
            icon={<TaskIcon width={18} height={18} />}
            label={t("tasksTab")}
            value="Tasks"
            tabActive={tabActive}
            handleTab={handleTab}
            badge={openTasks}
            badgeLabel={t("tasksOpenCount").replace("{n}", openTasks)}
          />
        )}
        <Tab
          icon={<ChartIcon width={18} height={18} />}
          label={t("insightsTab")}
          value="Insights"
          tabActive={tabActive}
          handleTab={handleTab}
        />
      </div>
    </div>
  );
};

export default CalendarTabSectionTop;
