import React, { useEffect, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import Switch from "../../common/Switch";
import useAccentClasses from "../../common/useAccentClasses";
import { useTranslation } from "../../../i18n";
import { selectAccount } from "../../../store/selectors";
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

// Calendars shown before the "Show N more" row; accounts can have dozens
// (shared, subscribed, holiday) and would otherwise dominate the screen.
const VISIBLE_COUNT = 3;

const ConnectedCalendars = ({ provider, accountId, list, enabledIds }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(!list.length);
  const [pendingId, setPendingId] = useState(null);

  const actions = PROVIDER_ACTIONS[provider];

  useEffect(() => {
    let cancelled = false;

    actions
      .fetchCalendarList(accountId)
      .catch((error) => console.log("Unable to load calendars:", error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, accountId]);

  const handleToggle = async (calendarId, nextEnabled) => {
    setPendingId(calendarId);
    try {
      await actions.setCalendarEnabled(calendarId, nextEnabled, accountId);
      await fetchEvents({ setIsEventSectionLoading: () => {}, provider, accountId });
    } catch (error) {
      console.log("Unable to update calendar sync:", error);
    } finally {
      setPendingId(null);
    }
  };

  if (isLoading) {
    return (
      <p className="px-1 text-[11px] text-gray-400 dark:text-slate-400">
        {t("loadingCalendars")}
      </p>
    );
  }

  if (!list.length) {
    return (
      <p className="px-1 text-[11px] text-gray-400 dark:text-slate-400">
        {t("noCalendarsFound")}
      </p>
    );
  }

  const alwaysVisible = list.slice(0, VISIBLE_COUNT);
  const extra = list.slice(VISIBLE_COUNT);
  const hiddenCount = extra.length;

  // Every row but the very first carries its own top rule, so the extra rows
  // can sit inside the height-animated wrapper below with their dividers
  // clipped along with them (a divide-y on the outer box would leave a stray
  // 1px line for the wrapper while it is collapsed).
  const renderRow = (calendar, hasTopRule) => {
    const enabled = enabledIds.includes(calendar.id);
    const isOnlyEnabled = enabled && enabledIds.length === 1;

    return (
      <div
        key={calendar.id}
        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 ${
          hasTopRule
            ? "border-t border-gray-200 dark:border-slate-700/60"
            : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
            style={{
              backgroundColor: calendar.backgroundColor || "#4285F4",
            }}
          />
          <span className="truncate text-[13px] text-gray-800 dark:text-slate-100">
            {calendar.summary}
          </span>
          {calendar.primary && (
            <span className="shrink-0 rounded px-1.5 py-px text-[10px] font-semibold bg-gray-100 text-gray-600 dark:bg-slate-700/70 dark:text-slate-300">
              {t("primaryBadge")}
            </span>
          )}
        </div>
        <div className="shrink-0">
          <Switch
            id={`calendar-${calendar.id}`}
            checked={enabled}
            disabled={pendingId === calendar.id || isOnlyEnabled}
            onChange={() => handleToggle(calendar.id, !enabled)}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-700/60 dark:bg-slate-800/50">
      {alwaysVisible.map((calendar, index) => renderRow(calendar, index > 0))}

      <AnimatePresence initial={false}>
        {isExpanded && hiddenCount > 0 && (
          <motion.div
            key="extra-calendars"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            {extra.map((calendar) => renderRow(calendar, true))}
          </motion.div>
        )}
      </AnimatePresence>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          aria-expanded={isExpanded}
          className={`flex w-full items-center gap-2.5 border-t border-gray-200 px-3 py-2.5 text-left duration-300 hover:bg-gray-50 dark:border-slate-700/60 dark:hover:bg-slate-800/60 ${accent.focus}`}
        >
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${accent.text} ${accent.border} ${accent.tint}`}
          >
            <PlusIcon
              width={14}
              height={14}
              className={`duration-200 ${isExpanded ? "rotate-45" : ""}`}
            />
          </div>
          <span className="flex-1 text-[13px] text-gray-600 dark:text-slate-300">
            {isExpanded
              ? t("showFewerCalendars")
              : t("showMoreCalendars").replace("{n}", hiddenCount)}
          </span>
          <DownChevronIcon
            width={16}
            height={16}
            className={`shrink-0 text-gray-400 duration-200 dark:text-slate-500 ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </div>
  );
};

const EMPTY = [];

const mapStateToProps = (state, ownProps) => {
  const account = selectAccount(state, ownProps.provider, ownProps.accountId);
  return {
    list: account?.calendars || EMPTY,
    enabledIds: account?.enabledIds || EMPTY,
  };
};

export default connect(mapStateToProps)(ConnectedCalendars);
