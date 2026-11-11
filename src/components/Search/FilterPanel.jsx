import { useContext, useState } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import { useTranslation } from "../../i18n";
import { ACCENT_SOLID, ACCENT_TEXT, ACCENT_UNDERLINE, accentClass } from "../common/accentStyles";
import CalendarsTab from "./filterPanel/CalendarsTab";
import { FILTER_TABS } from "./filterPanel/filterPanelConstants";
import PeopleTab from "./filterPanel/PeopleTab";
import TypeTab from "./filterPanel/TypeTab";
import useFilterPanelActions from "./filterPanel/useFilterPanelActions";
import useFilterPanelChips from "./filterPanel/useFilterPanelChips";
import useFilterPanelLocalInputs from "./filterPanel/useFilterPanelLocalInputs";
import WhenTab from "./filterPanel/WhenTab";
import { removeQueryToken } from "./searchUtils";

// The filter sheet: header (count + Reset for the open tab), the When /
// Type / People / Calendars tabs, and a footer with Clear all and a button
// showing how many events the filters leave. Every control just adds,
// replaces or removes one "field:value" chip in the page's filter string
// (`query` here), so the date tabs above the list and this sheet always
// agree. The calendar selection is the one exception — which calendars to
// search isn't an event property, so it's separate state
// (selectedCalendarKeys) rather than a chip.
const FilterPanel = ({
  query,
  onQueryChange,
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onOnlyCalendarKey,
  onClearCalendars,
  onConnectCalendar,
  focusRingClass,
  resultCount,
  isSearching,
  people,
  initialTab,
  onGrabStart,
  onClose,
}) => {
  const { t, language } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [activeTab, setActiveTab] = useState(initialTab || "when");

  const chipState = useFilterPanelChips(query);
  const localInputs = useFilterPanelLocalInputs(chipState);
  const actions = useFilterPanelActions({
    query,
    onQueryChange,
    onClearCalendars,
    chipState,
    localInputs,
  });

  const isCalendarsNarrowed = selectedCalendarKeys !== null;
  // Active filters per tab; the calendar selection counts as one on
  // Calendars, alongside its two switches.
  const countFor = (tab) =>
    chipState.chips.filter((chip) => tab.fields.includes(chip.field)).length +
    (tab.id === "calendars" ? Number(isCalendarsNarrowed) : 0);
  // What a tab's badge shows: the count, except Calendars reads "3/4" while
  // the selection is narrowed.
  const badgeFor = (tab) =>
    tab.id === "calendars" && isCalendarsNarrowed
      ? `${selectedCalendarKeys.size}/${sources.length}`
      : countFor(tab) || null;
  const totalCount = FILTER_TABS.reduce((sum, tab) => sum + countFor(tab), 0);
  const currentTab = FILTER_TABS.find((tab) => tab.id === activeTab) || FILTER_TABS[0];

  // Reset clears just the open tab; Clear all (footer) clears everything.
  const resetCurrentTab = () => {
    if (currentTab.id === "calendars") onClearCalendars();
    onQueryChange(
      chipState.chips
        .filter((chip) => currentTab.fields.includes(chip.field))
        .reduce((next, chip) => removeQueryToken(next, chip.raw), query),
    );
  };

  const tabProps = { ...chipState, ...localInputs, ...actions, people, language, focusRingClass, t };
  const showLabel = !isSearching
    ? t("filterDone")
    : resultCount === 1
      ? t("showOneEvent")
      : t("showEventsCount").replace("{n}", resultCount);

  return (
    <div
      id="search-filter-panel"
      role="dialog"
      aria-label={t("filters")}
      className="h-full flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900"
    >
      {/* The drag handle: pull the sheet down to close it (see FilterSheet). */}
      <div
        onPointerDown={onGrabStart}
        className="shrink-0 h-5 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
      >
        <span className="w-9 h-1 rounded-full bg-gray-300 dark:bg-slate-600" />
      </div>

      <div className="shrink-0 flex items-center justify-between gap-2 px-4">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">
            {t("filters")}
          </h3>
          {totalCount > 0 && (
            <span className="text-[11px] text-gray-500 dark:text-slate-400">
              {t("filtersActiveCount").replace("{n}", totalCount)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={resetCurrentTab}
          disabled={countFor(currentTab) === 0}
          className={`shrink-0 text-xs font-semibold rounded disabled:opacity-40 ${accentClass(ACCENT_TEXT, accentColor)} ${focusRingClass}`}
        >
          {t("filterReset")}
        </button>
      </div>

      <div
        role="tablist"
        className="shrink-0 flex gap-4 px-4 mt-2 border-b border-gray-200 dark:border-slate-800"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = tab.id === currentTab.id;
          const badge = badgeFor(tab);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`relative h-9 flex items-center gap-1 text-xs font-semibold whitespace-nowrap transition-colors ${focusRingClass} ${
                isActive
                  ? "text-gray-900 dark:text-slate-50"
                  : "text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-50"
              }`}
            >
              {t(tab.labelKey)}
              {badge && (
                <span className={`text-[11px] font-semibold ${accentClass(ACCENT_TEXT, accentColor)}`}>
                  {badge}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId="filter-sheet-tab-underline"
                  className={`absolute left-0 right-0 -bottom-px h-0.5 rounded-full ${accentClass(ACCENT_UNDERLINE, accentColor)}`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
        {currentTab.id === "when" && <WhenTab {...tabProps} />}
        {currentTab.id === "type" && <TypeTab {...tabProps} />}
        {currentTab.id === "people" && <PeopleTab {...tabProps} />}
        {currentTab.id === "calendars" && (
          <CalendarsTab
            {...tabProps}
            sources={sources}
            selectedCalendarKeys={selectedCalendarKeys}
            onToggleCalendarKey={onToggleCalendarKey}
            onOnlyCalendarKey={onOnlyCalendarKey}
            onClearCalendars={onClearCalendars}
            onConnectCalendar={onConnectCalendar}
          />
        )}
      </div>

      <div className="shrink-0 flex items-center gap-3 px-4 py-3 border-t border-gray-200 dark:border-slate-800">
        <button
          type="button"
          onClick={actions.handleClearFilters}
          disabled={totalCount === 0}
          className={`shrink-0 px-1 text-xs font-medium rounded text-gray-500 hover:text-gray-800 disabled:opacity-40 dark:text-slate-300 dark:hover:text-white ${focusRingClass}`}
        >
          {t("clearAll")}
        </button>
        <button
          type="button"
          onClick={onClose}
          className={`flex-1 h-10 rounded-xl text-xs font-semibold text-white transition-colors ${accentClass(ACCENT_SOLID, accentColor)} ${focusRingClass}`}
        >
          {showLabel}
        </button>
      </div>
    </div>
  );
};

export default FilterPanel;
