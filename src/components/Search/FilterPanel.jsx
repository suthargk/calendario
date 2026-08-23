import { useState } from "react";

import { AnimatePresence } from "framer-motion";

import { useTranslation } from "../../i18n";
import FilterChipsSummaryCard from "./filterPanel/FilterChipsSummaryCard";
import FilterPanelFooter from "./filterPanel/FilterPanelFooter";
import FilterTabBar from "./filterPanel/FilterTabBar";
import MeetingTabContent from "./filterPanel/MeetingTabContent";
import MoreTabContent from "./filterPanel/MoreTabContent";
import PeopleTabContent from "./filterPanel/PeopleTabContent";
import ReviewTabContent from "./filterPanel/ReviewTabContent";
import StatusTabContent from "./filterPanel/StatusTabContent";
import TimeTabContent from "./filterPanel/TimeTabContent";
import useFilterPanelActions from "./filterPanel/useFilterPanelActions";
import useFilterPanelChips from "./filterPanel/useFilterPanelChips";
import useFilterPanelLocalInputs from "./filterPanel/useFilterPanelLocalInputs";
import useReviewRows from "./filterPanel/useReviewRows";
import useScrollShadows from "./filterPanel/useScrollShadows";

// Filter UI on top of the same query string the search input already
// understands: every control here just adds/replaces/removes one of the
// when:/has:/attendee:/from: operator chips searchUtils.js recognizes, so
// typed queries and panel-driven ones stay a single source of truth (the
// chip row under the input, and the highlighted syntax inside it, reflect
// panel picks exactly the same way they'd reflect hand-typed ones).
// Calendar-source selection is the one exception — which calendars to
// search isn't a text-searchable event property, so it's tracked as
// separate state in the parent (selectedCalendarKeys) instead of a chip.
//
// Content is split across five tabs (Time/Meeting/People/Status/More) plus
// an optional Review tab, instead of one long scrolling list, so the
// popover stays a fixed height regardless of how many filters exist.
const FilterPanel = ({
  query,
  onQueryChange,
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onClearCalendars,
  focusRingClass,
  resultCount,
  onClose,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("time");

  const chipState = useFilterPanelChips(query);
  const localInputs = useFilterPanelLocalInputs(chipState);
  const actions = useFilterPanelActions({
    query,
    onQueryChange,
    onClearCalendars,
    chipState,
    localInputs,
  });
  const review = useReviewRows({ chipState, selectedCalendarKeys, activeTab, setActiveTab, t });
  const scrollShadows = useScrollShadows(activeTab);

  const tabProps = { ...chipState, ...localInputs, ...actions, focusRingClass, t };

  return (
    // Renders as a floating popover (see SearchInputBar, which positions
    // this absolutely below the search header) rather than pushing the
    // page's own content down — so it needs an opaque background of its
    // own. Square top corners and no top border, unlike every other edge —
    // this always sits flush against the search box's own bottom edge, so
    // the two read as one continuous card split by a single border line.
    <div className="rounded-b-xl border border-t-0 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg flex flex-col max-h-[65vh] overflow-hidden">
      <FilterChipsSummaryCard
        chipCount={chipState.chips.length}
        onClearFilters={actions.handleClearFilters}
        focusRingClass={focusRingClass}
        t={t}
      />

      <FilterTabBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showReviewTab={review.showReviewTab}
        focusRingClass={focusRingClass}
        t={t}
      />

      {/* flex-1 min-h-0 lives directly on the scrolling element itself so it
          participates correctly in the panel's own max-h-[65vh] shrink-to-
          fit. Position: sticky on the shadow children pins them to the
          current top/bottom of the *visible* scrolled area without needing
          a separate non-scrolling wrapper. */}
      <div
        ref={scrollShadows.scrollContentRef}
        onScroll={scrollShadows.updateScrollShadows}
        className="relative flex-1 min-h-0 overflow-y-auto"
      >
        {scrollShadows.showTopScrollShadow && (
          <div className="sticky top-0 h-4 -mb-4 z-10 pointer-events-none bg-gradient-to-b from-white dark:from-slate-900 to-transparent" />
        )}
        <div className="px-3 py-3 space-y-3">
          {/* mode="wait" so the outgoing tab's content finishes fading out
              before the incoming one fades in. Each tab's block carries its
              own key so AnimatePresence treats a tab switch as an
              exit+enter instead of an in-place update. */}
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === "time" && (
              <TimeTabContent {...tabProps} />
            )}
            {activeTab === "meeting" && <MeetingTabContent {...tabProps} />}
            {activeTab === "people" && <PeopleTabContent {...tabProps} />}
            {activeTab === "status" && <StatusTabContent {...tabProps} />}
            {activeTab === "more" && (
              <MoreTabContent
                {...tabProps}
                sources={sources}
                selectedCalendarKeys={selectedCalendarKeys}
                onToggleCalendarKey={onToggleCalendarKey}
              />
            )}
            {activeTab === "review" && (
              <ReviewTabContent
                visibleReviewRows={review.visibleReviewRows}
                hiddenReviewRowCount={review.hiddenReviewRowCount}
                reviewRows={review.reviewRows}
                reviewExpanded={review.reviewExpanded}
                setReviewExpanded={review.setReviewExpanded}
                setActiveTab={setActiveTab}
                resultCount={resultCount}
                focusRingClass={focusRingClass}
                t={t}
              />
            )}
          </AnimatePresence>
        </div>
        {scrollShadows.showBottomScrollShadow && (
          <div className="sticky bottom-0 h-4 -mt-4 z-10 pointer-events-none bg-gradient-to-t from-white dark:from-slate-900 to-transparent" />
        )}
      </div>

      <FilterPanelFooter
        activeTab={activeTab}
        resultCount={resultCount}
        hasActiveFilters={review.hasActiveFilters}
        onClearFilters={actions.handleClearFilters}
        onClose={onClose}
        focusRingClass={focusRingClass}
        t={t}
      />
    </div>
  );
};

export default FilterPanel;
