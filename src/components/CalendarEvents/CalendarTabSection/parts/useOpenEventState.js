import { useEffect, useState } from "react";

// Which event card(s) are expanded, plus the accordion-vs-independent
// open/close behavior (see shouldExpandMultipleEvents) and the
// search-selected "pending open" auto-expand + scroll-into-view flow.
export default function useOpenEventState({
  listRef,
  eventRefs,
  selectedDateEventList,
  isEventSectionLoading,
  isHolidaySectionLoading,
  shouldExpandMultipleEvents,
  pendingOpenEventId,
  onPendingEventOpened,
}) {
  const [openEventIds, setOpenEventIds] = useState([]);

  // With multi-expand off, opening an event collapses any other open event
  // (accordion behaviour). With it on, events can be expanded independently.
  const handleEventOpen = (id) => {
    setOpenEventIds((prevOpenEventIds) => {
      const isOpen = prevOpenEventIds.includes(id);

      if (!shouldExpandMultipleEvents) {
        return isOpen ? [] : [id];
      }

      return isOpen
        ? prevOpenEventIds.filter((openId) => openId !== id)
        : [...prevOpenEventIds, id];
    });
  };

  // Auto-opens a search-selected event once its day's events have loaded.
  // The event may not be in selectedDateEventList yet on the render right
  // after search closes (its month can still be fetching), so this keeps
  // re-checking as the list updates rather than firing once on mount.
  useEffect(() => {
    if (!pendingOpenEventId || isEventSectionLoading || isHolidaySectionLoading) {
      return;
    }

    const targetEvent = selectedDateEventList.find(
      (event) => event.id === pendingOpenEventId
    );
    if (!targetEvent) return;

    setOpenEventIds((prevOpenEventIds) =>
      prevOpenEventIds.includes(pendingOpenEventId)
        ? prevOpenEventIds
        : shouldExpandMultipleEvents
          ? [...prevOpenEventIds, pendingOpenEventId]
          : [pendingOpenEventId]
    );
    onPendingEventOpened?.();

    // Deliberately not cancelled by this effect's cleanup: onPendingEventOpened
    // above clears pendingOpenEventId, which re-runs this effect and would
    // cancel the timer before it ever fired (so the event opened but the list
    // never scrolled to it). The callback re-reads the refs when it runs and
    // returns early if the list is gone, so it's safe to leave running.
    setTimeout(() => {
      const listElement = listRef.current;
      const eventElement = eventRefs.current[pendingOpenEventId];
      if (!listElement || !eventElement) return;

      const listRect = listElement.getBoundingClientRect();
      const eventRect = eventElement.getBoundingClientRect();
      // Honour the element's scroll-margin-top: timeline cells set one so
      // the pinned Now bar and the hour label above don't cover the event.
      const scrollMargin =
        parseFloat(getComputedStyle(eventElement).scrollMarginTop) || 0;
      const scrollTop =
        listElement.scrollTop + (eventRect.top - listRect.top) - scrollMargin;

      listElement.scrollTo({
        top: Math.max(scrollTop, 0),
        behavior: "smooth",
      });
    }, 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pendingOpenEventId,
    selectedDateEventList,
    isEventSectionLoading,
    isHolidaySectionLoading,
    shouldExpandMultipleEvents,
    onPendingEventOpened,
  ]);

  return { openEventIds, handleEventOpen };
}
