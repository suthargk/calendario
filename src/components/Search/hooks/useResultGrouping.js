import { useMemo } from "react";

import dayjs from "dayjs";

import { getEventStart } from "../searchUtils";
import { getDayHeading } from "../dayGroups";
import { seriesKeyOf } from "../searchPageConstants";

// Date-sectioned views of the top-level results and an opened series, plus
// the flat sequence arrow-key navigation actually walks (whichever of
// upcoming/top-level/series is currently on screen).
export default function useResultGrouping({
  searchResults,
  topLevelResults,
  upcomingEvents,
  openSeries,
  language,
  isSearching,
  isFilterPanelOpen,
}) {
  // Day sections for the top-level list: Today and Tomorrow always lead,
  // regardless of where they fall chronologically among the matches (a plain
  // text search has no date floor, so past matches sort first), then one
  // section per day in chronological order. Headings come from getDayHeading
  // so they match the browse page's upcoming list. The `index` carried per
  // item is re-derived to match this final on-screen order, which is what
  // arrow-key navigation actually runs over via visualTopLevelResults —
  // reusing topLevelResults' chronological position instead used to desync
  // the highlighted row from the direction of travel.
  const groupedTopLevelResults = useMemo(() => {
    const todayKey = dayjs().format("YYYY-MM-DD");
    const tomorrowKey = dayjs().add(1, "day").format("YYYY-MM-DD");
    const groupsByKey = new Map();
    const keyOrder = [];

    topLevelResults.forEach((item) => {
      const start = getEventStart(item.event);
      const groupKey = dayjs(start).format("YYYY-MM-DD");
      let group = groupsByKey.get(groupKey);
      if (!group) {
        group = { key: groupKey, ...getDayHeading(start, language), items: [] };
        groupsByKey.set(groupKey, group);
        keyOrder.push(groupKey);
      }
      group.items.push(item);
    });

    const leadingKeys = [todayKey, tomorrowKey].filter((key) =>
      groupsByKey.has(key),
    );
    const remainingKeys = keyOrder.filter(
      (key) => key !== todayKey && key !== tomorrowKey,
    );

    let runningIndex = 0;
    return [...leadingKeys, ...remainingKeys].map((key) => {
      const group = groupsByKey.get(key);
      return {
        ...group,
        items: group.items.map((item) => ({ item, index: runningIndex++ })),
      };
    });
  }, [topLevelResults, language]);

  // The flat sequence arrow-key navigation walks for the top-level search
  // results: groupedTopLevelResults' final on-screen order (Today/Tomorrow
  // first), not topLevelResults' raw chronological order.
  const visualTopLevelResults = useMemo(
    () =>
      groupedTopLevelResults.flatMap((group) =>
        group.items.map(({ item }) => item),
      ),
    [groupedTopLevelResults],
  );

  const seriesOccurrences = useMemo(() => {
    if (!openSeries) return [];
    // Exclude the raw master itself: its `start`/`end` is the series' first
    // occurrence ever, not a real upcoming date, so it's not a row worth
    // rendering — only concrete expanded occurrences (which never carry a
    // `recurrence` array) belong in this list. If the search window(s)
    // loaded so far don't contain one yet, the list stays empty until "Show
    // next 6 months" finds one.
    return searchResults.filter(
      (event) => seriesKeyOf(event) === openSeries.key && !event.recurrence,
    );
  }, [searchResults, openSeries]);

  // Month sections for the opened series. The `index` carried per event
  // matches the flat seriesOccurrences order, which arrow-key navigation
  // runs over while the series view is open.
  const groupedSeriesOccurrences = useMemo(() => {
    const thisYear = dayjs().year();
    const groups = [];
    let currentGroup = null;

    seriesOccurrences.forEach((event, index) => {
      const start = dayjs(getEventStart(event));
      const groupKey = start.format("YYYY-MM");

      if (!currentGroup || currentGroup.key !== groupKey) {
        currentGroup = {
          key: groupKey,
          label: new Intl.DateTimeFormat(language, {
            month: "long",
            ...(start.year() !== thisYear ? { year: "numeric" } : {}),
          }).format(start.toDate()),
          items: [],
        };
        groups.push(currentGroup);
      }

      currentGroup.items.push({ event, index });
    });

    return groups;
  }, [seriesOccurrences, language]);

  // Arrow-key navigation runs over whichever list is on screen: the opened
  // series' occurrences, the collapsed top-level results, or the upcoming
  // section when not searching — except with the filter popover open, where
  // this stays empty on purpose: the keydown handler's ArrowUp/ArrowDown
  // branch yanks focus back to the search input whenever it fires outside a
  // result row, which would otherwise hijack focus away from the popover's
  // own filter buttons.
  const navigableItems = useMemo(() => {
    if (!isSearching) {
      return isFilterPanelOpen
        ? []
        : upcomingEvents.map((event) => ({ kind: "single", event }));
    }
    if (openSeries) {
      return seriesOccurrences.map((event) => ({ kind: "single", event }));
    }
    return visualTopLevelResults;
  }, [
    isSearching,
    isFilterPanelOpen,
    openSeries,
    seriesOccurrences,
    visualTopLevelResults,
    upcomingEvents,
  ]);

  return {
    groupedTopLevelResults,
    visualTopLevelResults,
    seriesOccurrences,
    groupedSeriesOccurrences,
    navigableItems,
  };
}
