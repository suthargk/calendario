import { useEffect, useRef, useState } from "react";

import { eventKeyOf } from "../searchPageConstants";
import { saveRecentSearch } from "../searchUtils";

// Arrow-key/Enter navigation across whichever list is currently on screen
// (browse's upcoming events, the top-level search results, or an opened
// series): activeIndex tracking, activation (drilling into a series /
// expanding a plain event's detail card), and the effects that keep
// activeIndex sane as the underlying list changes. Page-level focus/dismiss
// concerns (Escape, click-outside, focus-on-mount) live in
// usePageDismissEffects instead.
export default function useKeyboardNav({
  navigableItems,
  openEventKey,
  setOpenEventKey,
  setOpenSeries,
  trimmedQuery,
  openSeries,
  setRecentSearches,
  inputRef,
  activeRowRef,
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    setOpenEventKey(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedQuery, openSeries]);

  // navigableItems can shrink for reasons other than a query/series change
  // (e.g. the debounced remote search merging in and dedupeSearchResults
  // collapsing a few rows) — without this, activeIndex could keep pointing
  // past the new end of the list, and handleActivateItem below would throw
  // trying to read .kind off the resulting undefined item.
  useEffect(() => {
    setActiveIndex((prev) =>
      navigableItems.length ? Math.min(prev, navigableItems.length - 1) : 0,
    );
  }, [navigableItems.length]);

  const isInitialActiveIndexRef = useRef(true);
  useEffect(() => {
    // Skip on mount: activeIndex starts at 0, and the page should open
    // scrolled to its own top, not jump straight to wherever the first
    // navigable row happens to sit — scrollIntoView only makes sense once
    // the user has actually navigated.
    if (isInitialActiveIndexRef.current) {
      isInitialActiveIndexRef.current = false;
      return;
    }

    activeRowRef.current?.scrollIntoView({ block: "nearest" });
    // Arrow-key navigation can be driven from two places: the search input
    // (focus deliberately stays there) or a row itself once focus has
    // landed on one via Tab or a click. Only the latter case needs focus
    // actively moved along — detected here by checking whether whatever
    // currently holds focus is a nav row other than the new active one.
    if (
      document.activeElement?.getAttribute?.("data-nav-row") &&
      document.activeElement !== activeRowRef.current
    ) {
      activeRowRef.current?.focus({ preventScroll: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  // Row activation: series entries drill into their occurrence list, plain
  // events expand inline into their full detail card (accordion — opening
  // one closes any other). `index` is this event's position in whichever
  // list is currently navigable — passing it syncs arrow-key navigation to
  // start from whatever was just clicked.
  const handleToggleEventDetail = (event, index) => {
    const key = eventKeyOf(event);
    const isOpening = openEventKey !== key;

    if (isOpening && trimmedQuery) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    }
    setOpenEventKey(isOpening ? key : null);
    // Collapsing unmounts the expanded card, taking whatever inside it held
    // focus down with it — the browser drops focus to <body> rather than
    // handing it anywhere useful, silently breaking arrow-key navigation.
    // The Escape path already refocuses the input after collapsing; this
    // path (Enter on the expanded card, or a plain click) needs the same.
    if (!isOpening) {
      inputRef.current?.focus();
    }
    if (typeof index === "number") {
      setActiveIndex(index);
    }
  };

  const handleActivateItem = (item, index) => {
    // Belt-and-suspenders alongside the navigableItems.length clamp above —
    // activeIndex could theoretically still be mid-update the instant this
    // fires (e.g. Enter pressed the same tick the list shrinks).
    if (!item) return;

    if (item.kind === "series") {
      if (trimmedQuery) {
        setRecentSearches(saveRecentSearch(trimmedQuery));
      }
      setOpenSeries({ key: item.seriesKey, summary: item.event.summary });
      // The clicked row is about to unmount (top-level swaps for the series
      // view); without refocusing the input, focus falls back to
      // document.body and arrow-key navigation silently stops working.
      inputRef.current?.focus();
      return;
    }

    handleToggleEventDetail(item.event, index);
  };

  // Up/Down always walk the list, no matter what on the page currently
  // holds focus. Enter is narrower — only intercepted while the input
  // itself is focused, since a focused row's own Enter already activates it
  // natively via the browser's default button behavior.
  const handleKeyDown = (e) => {
    if (!navigableItems.length) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (
        e.target !== inputRef.current &&
        !e.target?.getAttribute?.("data-nav-row")
      ) {
        inputRef.current?.focus();
      }
      e.preventDefault();
      setActiveIndex((prev) =>
        e.key === "ArrowDown"
          ? (prev + 1) % navigableItems.length
          : (prev - 1 + navigableItems.length) % navigableItems.length,
      );
    } else if (e.key === "Enter" && e.target === inputRef.current) {
      e.preventDefault();
      handleActivateItem(navigableItems[activeIndex], activeIndex);
    }
  };

  // Left/Right for a horizontally-wrapping row of buttons (the quick-filter
  // tabs): moves native focus to the previous/next chip, wrapping at
  // either end. Only acts while focus is already on one of the row's own
  // buttons, so it doesn't interfere with Up/Down list navigation bubbling
  // up from anywhere else on the page.
  const handleChipRowKeyDown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;

    const chips = Array.from(e.currentTarget.querySelectorAll("button"));
    const currentIndex = chips.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    e.preventDefault();
    e.stopPropagation();
    const nextIndex =
      (currentIndex + (e.key === "ArrowRight" ? 1 : -1) + chips.length) %
      chips.length;
    chips[nextIndex].focus();
  };

  return {
    activeIndex,
    setActiveIndex,
    handleKeyDown,
    handleChipRowKeyDown,
    handleActivateItem,
    handleToggleEventDetail,
  };
}
