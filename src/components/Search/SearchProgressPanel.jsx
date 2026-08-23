import { useContext, useState } from "react";

import { AccentColorContext } from "../../App";
import { outlineColor } from "../../color";
import SearchProgressHeader from "./searchProgress/SearchProgressHeader";
import SearchProgressRetryBanner from "./searchProgress/SearchProgressRetryBanner";
import SearchProgressSummaryBody from "./searchProgress/SearchProgressSummaryBody";
import useSearchProgressGroups from "./searchProgress/useSearchProgressGroups";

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
  const { accentColor } = useContext(AccentColorContext);
  const [isExpanded, setIsExpanded] = useState(false);
  const focusRingClass = `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  const { doneCount, failedCount, isLoading, groups, totalEventsFound } =
    useSearchProgressGroups(sources, googleEmail, outlookEmail, zoomEmail);

  const hasFailures = !isLoading && failedCount > 0;
  const succeededCount = sources.length - failedCount;
  const accountsCount = groups.length;

  return (
    <div className="space-y-2">
      <div className="space-y-2.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/40 px-2.5 py-2.5">
        <SearchProgressHeader
          isLoading={isLoading}
          hasFailures={hasFailures}
          sources={sources}
          doneCount={doneCount}
          failedCount={failedCount}
          succeededCount={succeededCount}
          accountsCount={accountsCount}
          totalEventsFound={totalEventsFound}
          isExpanded={isExpanded}
          setIsExpanded={setIsExpanded}
          accentColor={accentColor}
          focusRingClass={focusRingClass}
        />
        <SearchProgressSummaryBody
          isLoading={isLoading}
          sources={sources}
          isExpanded={isExpanded}
          groups={groups}
          focusRingClass={focusRingClass}
        />
      </div>
      {hasFailures && (
        <SearchProgressRetryBanner onRetry={onRetry} accentColor={accentColor} />
      )}
    </div>
  );
};

export default SearchProgressPanel;
