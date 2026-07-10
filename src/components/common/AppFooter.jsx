import React, { useState } from "react";

import CalendarIcon from "../../assets/icons/CalendarIcon";
import ExternalLinkIcon from "../../assets/icons/ExternalLinkIcon";
import { useTranslation } from "../../i18n";
import ToolTip from "./ToolTip";

const GOOGLE_CALENDAR_URL = "https://calendar.google.com/calendar/r";

const AppFooter = () => {
  const { t } = useTranslation();
  const [onNoticeMouseOver, setOnNoticeMouseOver] = useState(false);
  const [onLinkMouseOver, setOnLinkMouseOver] = useState(false);

  return (
    <div className="shrink-0 flex items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-slate-700">
      <div
        className="relative flex items-center gap-1 text-gray-500 dark:text-slate-400 min-w-0 cursor-pointer"
        onMouseEnter={() => setOnNoticeMouseOver(true)}
        onMouseLeave={() => setOnNoticeMouseOver(false)}
      >
        <CalendarIcon width={14} height={14} className="shrink-0" />
        <p className="text-[11px] whitespace-nowrap overflow-hidden text-ellipsis">
          {t("allTimesLocal")}
        </p>
        {onNoticeMouseOver && (
          <ToolTip direction="top" text={t("allTimesLocal")} />
        )}
      </div>
      <a
        href={GOOGLE_CALENDAR_URL}
        target="_blank"
        rel="noreferrer"
        onMouseEnter={() => setOnLinkMouseOver(true)}
        onMouseLeave={() => setOnLinkMouseOver(false)}
        className="relative shrink-0 flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors duration-200"
      >
        {t("viewFullCalendar")}
        <ExternalLinkIcon width={11} height={11} />
        {onLinkMouseOver && (
          <ToolTip direction="top" text={t("viewFullCalendar")} />
        )}
      </a>
    </div>
  );
};

export default AppFooter;
