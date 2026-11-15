import React, { useState } from "react";

import { connect } from "react-redux";

import CalendarIcon from "../../assets/icons/CalendarIcon";
import ExternalLinkIcon from "../../assets/icons/ExternalLinkIcon";
import GmailIcon from "../../assets/icons/GmailIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import useTimelinePrefs from "../../hooks/useTimelinePrefs";
import useTimelineView from "../../hooks/useTimelineView";
import { useTranslation } from "../../i18n";
import { zoneCity } from "../../utils/secondTimeZone";
import { fill } from "../CreateEvent/repeatLabels";
import ToolTip from "./ToolTip";
import TasksFooterStatus from "../Tasks/TasksFooterStatus";
import { selectIsProviderConnected } from "../../store/selectors";

const GOOGLE_CALENDAR_URL = "https://calendar.google.com/calendar/r";
const OUTLOOK_CALENDAR_URL = "https://outlook.live.com/calendar/view/month";

const ProviderLink = ({ href, label, Icon, showLabel }) => {
  const [isMouseOver, setIsMouseOver] = useState(false);

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onMouseEnter={() => setIsMouseOver(true)}
      onMouseLeave={() => setIsMouseOver(false)}
      className="relative shrink-0 flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors duration-200"
    >
      <Icon
        {...(!showLabel
          ? { width: 16, height: 16 }
          : { width: 12, height: 12 })}
        className="shrink-0"
      />
      {showLabel && (
        <>
          <span>{label}</span> <ExternalLinkIcon width={11} height={11} />
        </>
      )}

      {isMouseOver && (
        <ToolTip
          direction="top"
          text={label}
          parentDivClass="right-0"
          icon={<ExternalLinkIcon width={9} height={9} />}
        />
      )}
    </a>
  );
};

const AppFooter = ({ isUserSignedIn, isOutlookSignedIn, isTasksTab = false }) => {
  const { t } = useTranslation();
  const [onNoticeMouseOver, setOnNoticeMouseOver] = useState(false);
  // With a second time zone on the timeline, the footer names it.
  const { secondZone } = useTimelinePrefs();
  const isTimelineView = useTimelineView();
  const notice =
    secondZone && isTimelineView ? fill(t("allTimesLocalWithZone"), { city: zoneCity(secondZone) }) : t("allTimesLocal");

  const providerLinks = [
    isUserSignedIn && {
      key: "google",
      href: GOOGLE_CALENDAR_URL,
      label: t("viewFullCalendar"),
      Icon: GmailIcon,
    },
    isOutlookSignedIn && {
      key: "outlook",
      href: OUTLOOK_CALENDAR_URL,
      label: t("viewFullCalendar"),
      Icon: OutlookIcon,
    },
  ].filter(Boolean);

  // With a single connected provider there's room for the full "View full
  // calendar" text; with both, only icons fit the footer's width, so the
  // label moves into each link's tooltip instead.
  const showLabel = providerLinks.length <= 1;

  // The Tasks tab's footer says where its tasks come from and how fresh they are.
  if (isTasksTab) {
    return (
      <div className="shrink-0 flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-slate-700">
        <TasksFooterStatus />
      </div>
    );
  }

  return (
    <div className="shrink-0 flex items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-slate-700">
      <div
        className="relative flex items-center gap-1 text-gray-500 dark:text-slate-400 min-w-0 cursor-pointer"
        onMouseEnter={() => setOnNoticeMouseOver(true)}
        onMouseLeave={() => setOnNoticeMouseOver(false)}
      >
        <CalendarIcon width={14} height={14} className="shrink-0" />
        <p className="text-[11px] whitespace-nowrap overflow-hidden text-ellipsis">
          {notice}
        </p>
        {onNoticeMouseOver && showLabel && (
          <ToolTip direction="top" text={notice} />
        )}
      </div>
      {providerLinks.length > 0 && (
        <div className="flex items-center gap-2 shrink-0">
          {providerLinks.map(({ key, href, label, Icon }) => (
            <ProviderLink
              key={key}
              href={href}
              label={label}
              Icon={Icon}
              showLabel={showLabel}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const mapStateToProps = (state) => ({
  isUserSignedIn: selectIsProviderConnected(state, "google"),
  isOutlookSignedIn: selectIsProviderConnected(state, "outlook"),
});

export default connect(mapStateToProps)(AppFooter);
