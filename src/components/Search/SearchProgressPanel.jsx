import React, { useContext, useMemo, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import CheckedIcon from "../../assets/icons/CheckedIcon";
import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import GoogleIcon from "../../assets/icons/GoogleIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import { outlineColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";
import SearchSourceRow from "./SearchSourceRow";

const PROVIDER_META = {
  google: { Icon: GoogleIcon, fallbackLabel: "Google" },
  outlook: { Icon: OutlookIcon, fallbackLabel: "Outlook" },
  zoom: { Icon: ZoomIcon, fallbackLabel: "Zoom" },
};

// One account's row inside the expanded summary: provider icon, account
// email (falling back to a generic provider label if the profile fetch
// hasn't landed yet), its calendar count, a status dot, and its own chevron
// to fold away that account's calendar breakdown independently of the other
// account. Starts open — every account is expanded the moment the summary
// itself is opened, matching the reference design.
const AccountSummaryGroup = ({ provider, email, sources, focusRingClass }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(true);
  const { Icon, fallbackLabel } = PROVIDER_META[provider];
  const isLoading = sources.some((source) => source.status === "pending");
  const hasFailures =
    !isLoading && sources.some((source) => source.status === "error");

  return (
    <div>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`w-full flex items-center gap-2 px-1.5 py-1.5 rounded-lg hover:bg-gray-100/70 dark:hover:bg-slate-800/70 ${focusRingClass}`}
      >
        <Icon width={16} height={16} className="shrink-0" />
        <span className="flex-1 min-w-0 text-left">
          <span className="block text-xs font-medium text-gray-700 dark:text-white truncate">
            {email || fallbackLabel}
          </span>
          <span className="block text-[11px] text-gray-400 dark:text-slate-500">
            {sources.length}{" "}
            {sources.length === 1 ? t("calendarWord") : t("calendarsWord")}
          </span>
        </span>
        <span
          className={`shrink-0 h-1.5 w-1.5 rounded-full ${
            isLoading
              ? "bg-gray-300 dark:bg-slate-600"
              : hasFailures
                ? "bg-amber-400 dark:bg-amber-400"
                : "bg-green-400 dark:bg-green-400"
          }`}
        />
        <DownChevronIcon
          width={14}
          height={14}
          className={`shrink-0 text-gray-400 dark:text-slate-500 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-6 space-y-0.5 pb-1">
              {sources.map((source) => (
                <SearchSourceRow key={source.key} source={source} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Per-calendar status for the current query, one row per calendar returned
// by buildSearchSources — mirrors the "N of M calendars responded" progress
// a multi-source search naturally has, instead of the single all-or-nothing
// spinner the search used to show. Stays mounted for the life of the query
// (not just while the request is in flight) so each row's final count is
// still visible once everything has responded, with the header switching
// from a spinner to a checkmark (or an amber warning if some sources errored)
// to reflect that.
//
// While a search is in flight, this renders the flat live-progress list (one
// row per calendar, grouped by provider) so per-calendar spinners/checkmarks
// stay visible as they land. Once every source has responded, the panel
// switches to a collapsed summary card — accounts/calendars/events-found
// counts plus a provider-pill overview — that can be expanded into a full
// per-account, per-calendar breakdown via the "View calendars" toggle.
const SearchProgressPanel = ({
  sources,
  onRetry,
  googleEmail,
  outlookEmail,
  zoomEmail,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isExpanded, setIsExpanded] = useState(false);
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  const { doneCount, failedCount, isLoading, groups, totalEventsFound } =
    useMemo(() => {
      const done = sources.filter(
        (source) => source.status !== "pending",
      ).length;
      const failed = sources.filter(
        (source) => source.status === "error",
      ).length;
      const googleSources = sources.filter(
        (source) => source.provider === "google",
      );
      const outlookSources = sources.filter(
        (source) => source.provider === "outlook",
      );
      const zoomSources = sources.filter(
        (source) => source.provider === "zoom",
      );
      const totalEvents = sources.reduce(
        (sum, source) => sum + (source.status === "done" ? source.count : 0),
        0,
      );
      return {
        doneCount: done,
        failedCount: failed,
        isLoading: done < sources.length,
        groups: [
          googleSources.length
            ? { provider: "google", email: googleEmail, sources: googleSources }
            : null,
          outlookSources.length
            ? {
                provider: "outlook",
                email: outlookEmail,
                sources: outlookSources,
              }
            : null,
          zoomSources.length
            ? { provider: "zoom", email: zoomEmail, sources: zoomSources }
            : null,
        ].filter(Boolean),
        totalEventsFound: totalEvents,
      };
    }, [sources, googleEmail, outlookEmail, zoomEmail]);

  const hasFailures = !isLoading && failedCount > 0;
  const succeededCount = sources.length - failedCount;
  const accountsCount = groups.length;

  return (
    <div className="space-y-2">
      <div className="space-y-2.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/40 px-2.5 py-2.5">
        <div
          className={`flex items-start gap-2 px-1.5 py-1.5 rounded-lg ${
            isLoading
              ? ""
              : `border-b dark:border-slate-800 ${
                  hasFailures
                    ? "bg-amber-50/70 dark:bg-transparent border-amber-100"
                    : "bg-green-50/70 dark:bg-transparent border-green-100"
                }`
          }`}
        >
          <span
            className={`shrink-0 flex items-center justify-center w-5 h-5 mt-0.5 rounded-full overflow-hidden transition-colors duration-200 ${
              isLoading
                ? "bg-gray-100 dark:bg-slate-700"
                : hasFailures
                  ? "bg-amber-100 dark:bg-amber-500/20 dark:ring-1 dark:ring-amber-400/40"
                  : "bg-green-100 dark:bg-green-500/20 dark:ring-1 dark:ring-green-400/40"
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {isLoading ? (
                <motion.span
                  key="spinner"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.15 }}
                  className="flex items-center justify-center"
                >
                  <SpinnerIcon className="w-3 h-3 animate-spin text-gray-400 dark:text-slate-400" />
                </motion.span>
              ) : (
                <motion.span
                  key="check"
                  initial={{ opacity: 0, scale: 0.3, rotate: -45 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.3 }}
                  transition={{ type: "spring", stiffness: 500, damping: 22 }}
                  className="flex items-center justify-center"
                >
                  <CheckedIcon
                    width={10}
                    height={10}
                    className={
                      hasFailures
                        ? "text-amber-600 dark:text-amber-300"
                        : "text-green-600 dark:text-green-300"
                    }
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-700 dark:text-white truncate">
                {isLoading
                  ? t("searchingFullCalendar")
                  : hasFailures
                    ? `${succeededCount} ${t("of")} ${sources.length} ${t("calendarsSearchedPartial")}`
                    : t("allCalendarsSearched")}
              </p>
              {!isLoading && sources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  aria-expanded={isExpanded}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2 pr-1.5 py-1 text-[11px] font-medium hover:bg-gray-50 dark:hover:bg-slate-800 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${focusRingClass}`}
                >
                  {isExpanded ? t("hideSummary") : t("viewSummary")}
                  <DownChevronIcon
                    width={12}
                    height={12}
                    className={`shrink-0 transition-transform duration-150 ${isExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              )}
            </div>
            <p className="text-[10px] text-gray-400 dark:text-slate-500">
              {isLoading
                ? `${doneCount}/${sources.length} ${t("calendarsResponded")}`
                : hasFailures
                  ? `${failedCount} ${failedCount === 1 ? t("calendarCouldntBeSearched") : t("calendarsCouldntBeSearched")}`
                  : `${accountsCount} ${accountsCount === 1 ? t("accountWord") : t("accountsWord")} · ${sources.length} ${sources.length === 1 ? t("calendarWord") : t("calendarsWord")} · ${totalEventsFound} ${t("eventsFoundLabel")}`}
            </p>
          </div>
        </div>

        <AnimatePresence initial={false} mode="wait">
          {!isLoading && sources.length > 0 && (
            isExpanded ? (
              <motion.div
                key="accounts"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="space-y-1">
                  {groups.map((group, index) => (
                    <div
                      key={group.provider}
                      className={
                        index > 0
                          ? "border-t border-gray-100 dark:border-slate-800 pt-1"
                          : undefined
                      }
                    >
                      <AccountSummaryGroup
                        {...group}
                        focusRingClass={focusRingClass}
                      />
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="pills"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {groups.map((group) => {
                    const { Icon, fallbackLabel } = PROVIDER_META[group.provider];
                    // Count of *accounts* for this provider, not calendars —
                    // this app only ever signs in one Google + one Outlook
                    // account at a time, so this is always 1 today. Written
                    // generically (rather than hardcoded to "no count") so a
                    // future multi-account signed-in list would correctly
                    // start showing "×N" once there's more than one to count.
                    const accountCount = groups.filter(
                      (g) => g.provider === group.provider,
                    ).length;
                    return (
                      <span
                        key={group.provider}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-gray-600 dark:text-slate-300"
                      >
                        <Icon width={11} height={11} className="shrink-0" />
                        {fallbackLabel}
                        {accountCount > 1 ? ` ×${accountCount}` : ""}
                      </span>
                    );
                  })}
                </div>
              </motion.div>
            )
          )}
        </AnimatePresence>
      </div>
      {hasFailures && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2">
          <span className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircleIcon
              width={16}
              height={16}
              className="shrink-0 text-amber-500 dark:text-amber-400"
            />
            {t("someCalendarsCouldntBeSearched")}
          </span>
          <button
            type="button"
            onClick={onRetry}
            className={`shrink-0 flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} rounded`}
          >
            {t("retryFailed")}
            <RefreshIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchProgressPanel;
