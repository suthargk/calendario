import React, { useEffect, useState } from "react";

import { connect } from "react-redux";

import Switch from "../../common/Switch";
import { useTranslation } from "../../../i18n";
import {
  fetchCalendarList,
  fetchEvents,
  setCalendarEnabled,
} from "../../../store/services";
import {
  fetchOutlookCalendarList,
  setOutlookCalendarEnabled,
} from "../../../store/services/outlook";

const PROVIDER_ACTIONS = {
  google: { fetchCalendarList, setCalendarEnabled },
  outlook: {
    fetchCalendarList: fetchOutlookCalendarList,
    setCalendarEnabled: setOutlookCalendarEnabled,
  },
};

const ConnectedCalendars = ({ provider, list, enabledIds }) => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(!list.length);
  const [pendingId, setPendingId] = useState(null);

  const actions = PROVIDER_ACTIONS[provider];

  useEffect(() => {
    let cancelled = false;

    actions
      .fetchCalendarList()
      .catch((error) => console.log("Unable to load calendars:", error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const handleToggle = async (calendarId, nextEnabled) => {
    setPendingId(calendarId);
    try {
      await actions.setCalendarEnabled(calendarId, nextEnabled);
      await fetchEvents({ setIsEventSectionLoading: () => {}, provider });
    } catch (error) {
      console.log("Unable to update calendar sync:", error);
    } finally {
      setPendingId(null);
    }
  };

  if (isLoading) {
    return (
      <p className="text-[11px] text-gray-400 dark:text-slate-500">
        {t("loadingCalendars")}
      </p>
    );
  }

  if (!list.length) {
    return (
      <p className="text-[11px] text-gray-400 dark:text-slate-500">
        {t("noCalendarsFound")}
      </p>
    );
  }

  return (
    <div className="divide-y divide-gray-100 dark:divide-slate-700">
      {list.map((calendar) => {
        const enabled = enabledIds.includes(calendar.id);
        const isOnlyEnabled = enabled && enabledIds.length === 1;

        return (
          <div
            key={calendar.id}
            className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: calendar.backgroundColor || "#4285F4",
                }}
              />
              <span className="text-xs text-gray-700 dark:text-slate-200 truncate">
                {calendar.summary}
                {calendar.primary ? ` (${t("primaryCalendar")})` : ""}
              </span>
            </div>
            <Switch
              id={`calendar-${calendar.id}`}
              checked={enabled}
              disabled={pendingId === calendar.id || isOnlyEnabled}
              onChange={() => handleToggle(calendar.id, !enabled)}
            />
          </div>
        );
      })}
    </div>
  );
};

const mapStateToProps = (state, ownProps) => {
  const slice =
    ownProps.provider === "outlook" ? state.outlookCalendars : state.calendars;
  return {
    list: slice.list,
    enabledIds: slice.enabledIds,
  };
};

export default connect(mapStateToProps)(ConnectedCalendars);
