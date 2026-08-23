import { useEffect, useRef, useState } from "react";

import { getRecentSearches } from "../../../Search/searchUtils";

// A first-time user with no recent searches yet has nothing this dropdown
// could usefully show — clicking straight into the full search page (the
// old behavior) serves them better than a click that reveals an empty box.
export default function useRecentSearchesDropdown(onOpenSearch) {
  // Only populated (and the dropdown below only ever shown) once the user
  // has actually opened it — getRecentSearches() reads localStorage, no
  // need to pay that on every render of the calendar screen.
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  // Which recent-search row Up/Down navigation currently highlights —
  // reset to the top every time the dropdown opens fresh.
  const [activeIndex, setActiveIndex] = useState(0);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  // One entry per rendered row, indexed to match recentSearches — populated
  // via each row's ref callback below, used to scroll the active one into
  // view as activeIndex changes.
  const itemRefs = useRef([]);

  const handleTriggerClick = () => {
    const recent = getRecentSearches();
    if (!recent.length) {
      onOpenSearch();
      return;
    }
    setRecentSearches(recent);
    setActiveIndex(0);
    setIsDropdownOpen((prev) => !prev);
  };

  const handleSelectRecent = (recentQuery) => {
    setIsDropdownOpen(false);
    onOpenSearch(recentQuery);
  };

  // Same click-outside pattern as SearchPage's own filter popover (see
  // index.jsx) — the button is excluded from the check so its own onClick
  // (which already toggles isDropdownOpen) doesn't get instantly undone by
  // this listener treating the same click as "outside". Bundled in here too:
  // Up/Down walk the recent-searches list regardless of what currently holds
  // focus (the trigger button stays focused after the opening click, same as
  // a native combobox), Enter activates the highlighted one, Escape closes.
  // activeIndex is a dependency so Enter always reads the current highlight
  // rather than the value from whichever render first attached this
  // listener.
  useEffect(() => {
    if (!isDropdownOpen) return;

    const onPointerDown = (e) => {
      if (
        dropdownRef.current?.contains(e.target) ||
        buttonRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsDropdownOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
      } else if (e.key === "ArrowDown" && recentSearches.length) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % recentSearches.length);
      } else if (e.key === "ArrowUp" && recentSearches.length) {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + recentSearches.length) % recentSearches.length
        );
      } else if (e.key === "Enter" && recentSearches[activeIndex]) {
        e.preventDefault();
        handleSelectRecent(recentSearches[activeIndex]);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDropdownOpen, recentSearches, activeIndex]);

  // Keeps the highlighted row in view as Up/Down moves past the visible
  // (max-h-60, scrollable) portion of the list.
  useEffect(() => {
    if (!isDropdownOpen) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [isDropdownOpen, activeIndex]);

  // recentSearches can shrink from under activeIndex (removing a row via its
  // own "x") — without this it could keep pointing past the new end of the
  // list.
  useEffect(() => {
    setActiveIndex((prev) =>
      recentSearches.length ? Math.min(prev, recentSearches.length - 1) : 0
    );
  }, [recentSearches.length]);

  return {
    isDropdownOpen,
    setIsDropdownOpen,
    recentSearches,
    setRecentSearches,
    activeIndex,
    setActiveIndex,
    dropdownRef,
    buttonRef,
    itemRefs,
    handleTriggerClick,
    handleSelectRecent,
  };
}
