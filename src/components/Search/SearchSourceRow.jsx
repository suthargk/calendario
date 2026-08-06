import React from "react";

import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import GmailIcon from "../../assets/icons/GmailIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import { getCalendarDisplayName } from "../../hooks/useCalendarInfo";
import { useTranslation } from "../../i18n";

// One calendar's live status inside SearchProgressPanel: still searching,
// responded with a count, or failed. `source.calendar` is the matching entry
// from the provider's calendarList (see buildSearchSources in searchUtils.js)
// — it can be null if that list hasn't loaded yet (or, for Zoom, always —
// Zoom has no calendar list of its own), in which case the row falls back
// to a generic provider label instead of the real calendar name.
const SearchSourceRow = ({ source }) => {
  const { t } = useTranslation();
  const { provider, calendar, status, count } = source;

  const ProviderIcon =
    provider === "outlook"
      ? OutlookIcon
      : provider === "zoom"
        ? ZoomIcon
        : GmailIcon;
  const name = calendar
    ? getCalendarDisplayName(calendar, t)
    : provider === "outlook"
      ? "Outlook"
      : provider === "zoom"
        ? "Zoom"
        : "Google";
  const dotColor = calendar?.backgroundColor || "#9CA3AF";

  return (
    <div className="flex items-center gap-2 px-1.5 py-1">
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <span className="flex-1 min-w-0 text-xs text-gray-600 dark:text-slate-300 whitespace-nowrap overflow-hidden text-ellipsis">
        {name}
      </span>
      {status === "pending" ? (
        <span className="shrink-0 flex items-center gap-1 text-[11px] text-gray-400 dark:text-slate-500">
          <SpinnerIcon className="w-3 h-3 animate-spin" />
          {t("searchingStatus")}
        </span>
      ) : status === "error" ? (
        <span className="shrink-0 text-[11px] text-rose-400 dark:text-rose-400">
          {t("sourceLoadFailed")}
        </span>
      ) : (
        <span className="shrink-0 flex items-center gap-1 text-[11px] text-gray-400 dark:text-slate-500">
          <CheckedRoundedIcon
            width={11}
            height={11}
            className="text-green-500 dark:text-green-400"
          />
          <span className="tabular-nums text-right inline-block">{count}</span>
          {t("events")}
        </span>
      )}
    </div>
  );
};

export default SearchSourceRow;
