import React, { useContext, useMemo } from "react";

import { AccentColorContext } from "../../App";
import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import CheckedIcon from "../../assets/icons/CheckedIcon";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import { outlineColor } from "../../color";
import { useTranslation } from "../../i18n";
import SearchSourceRow from "./SearchSourceRow";

// Per-calendar status for the current query, one row per calendar returned
// by buildSearchSources — mirrors the "N of M calendars responded" progress
// a multi-source search naturally has, instead of the single all-or-nothing
// spinner the search used to show. Stays mounted for the life of the query
// (not just while the request is in flight) so each row's final count is
// still visible once everything has responded, with the header switching
// from a spinner to a checkmark (or an amber warning if some sources errored)
// to reflect that.
const SearchProgressPanel = ({ sources, onRetry }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  const { doneCount, failedCount, isLoading, groups } = useMemo(() => {
    const done = sources.filter((source) => source.status !== "pending").length;
    const failed = sources.filter((source) => source.status === "error").length;
    const googleSources = sources.filter((source) => source.provider === "google");
    const outlookSources = sources.filter((source) => source.provider === "outlook");
    return {
      doneCount: done,
      failedCount: failed,
      isLoading: done < sources.length,
      groups: [googleSources, outlookSources].filter((group) => group.length > 0),
    };
  }, [sources]);

  const hasFailures = !isLoading && failedCount > 0;
  const succeededCount = sources.length - failedCount;

  return (
    <div className="space-y-2">
      <div className="space-y-2.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/40 dark:shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] px-2.5 py-2.5">
        <div
          className={`flex items-start gap-2 px-1.5 py-1.5 rounded-lg border-b ${
            isLoading
              ? "border-gray-100 dark:border-slate-800"
              : hasFailures
                ? "bg-amber-50/70 dark:bg-amber-500/10 border-amber-100 dark:border-amber-400/30 dark:shadow-[0_0_20px_-6px_rgba(245,158,11,0.35)]"
                : "bg-green-50/70 dark:bg-green-500/10 border-green-100 dark:border-green-400/30 dark:shadow-[0_0_20px_-6px_rgba(34,197,94,0.35)]"
          }`}
        >
          <span
            className={`shrink-0 flex items-center justify-center w-5 h-5 mt-0.5 rounded-full ${
              isLoading
                ? "bg-gray-100 dark:bg-slate-700"
                : hasFailures
                  ? "bg-amber-100 dark:bg-amber-500/20 dark:ring-1 dark:ring-amber-400/40 dark:shadow-[0_0_10px_0_rgba(251,191,36,0.5)]"
                  : "bg-green-100 dark:bg-green-500/20 dark:ring-1 dark:ring-green-400/40 dark:shadow-[0_0_10px_0_rgba(74,222,128,0.5)]"
            }`}
          >
            {isLoading ? (
              <SpinnerIcon className="w-3 h-3 animate-spin text-gray-400 dark:text-slate-400" />
            ) : (
              <CheckedIcon
                width={10}
                height={10}
                className={hasFailures ? "text-amber-600 dark:text-amber-300" : "text-green-600 dark:text-green-300"}
              />
            )}
          </span>
          <div>
            <p className="text-sm text-gray-700 dark:text-white">
              {isLoading
                ? t("searchingFullCalendar")
                : hasFailures
                  ? `${succeededCount} ${t("of")} ${sources.length} ${t("calendarsSearchedPartial")}`
                  : t("allCalendarsSearched")}
            </p>
            <p className="text-xs text-gray-400 dark:text-slate-500">
              {isLoading
                ? `${doneCount}/${sources.length} ${t("calendarsResponded")}`
                : hasFailures
                  ? `${failedCount} ${failedCount === 1 ? t("calendarCouldntBeSearched") : t("calendarsCouldntBeSearched")}`
                  : `${doneCount}/${sources.length} ${t("calendarsResponded")}`}
            </p>
          </div>
        </div>
        <div className="space-y-2.5">
          {groups.map((group, index) => (
            <div
              key={group[0].provider}
              className={
                index > 0
                  ? "space-y-0.5 border-t border-gray-100 dark:border-slate-800 pt-2"
                  : "space-y-0.5"
              }
            >
              {group.map((source) => (
                <SearchSourceRow key={source.key} source={source} />
              ))}
            </div>
          ))}
        </div>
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
