import { useLayoutEffect, useRef, useState } from "react";

// The card lives inside CalendarListSection's `overflow-auto` list, so a
// menu positioned relative to the card gets clipped whenever the card sits
// near the bottom of that scroll area. Position it against the `.app`
// panel bounds instead (its actual clipping boundary) and flip it above
// the trigger button when there isn't room below.
export default function useMoreOptionMenu() {
  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);
  const [moreOptionMenuPosition, setMoreOptionMenuPosition] = useState(null);
  const moreOptionButtonRef = useRef(null);
  const moreOptionMenuRef = useRef(null);

  useLayoutEffect(() => {
    if (!isMoreOptionOpen) return;

    const buttonEl = moreOptionButtonRef.current;
    const menuEl = moreOptionMenuRef.current;
    if (!buttonEl || !menuEl) return;

    const appEl = document.querySelector(".app");
    const boundsRect = appEl
      ? appEl.getBoundingClientRect()
      : {
          top: 0,
          bottom: window.innerHeight,
          left: 0,
          right: window.innerWidth,
        };

    const buttonRect = buttonEl.getBoundingClientRect();
    const menuHeight = menuEl.offsetHeight;
    const menuWidth = menuEl.offsetWidth;
    const gap = 10;
    const edge = 8;

    const spaceBelow = boundsRect.bottom - buttonRect.bottom - gap - edge;
    const spaceAbove = buttonRect.top - boundsRect.top - gap - edge;
    const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    // Hung so its caret sits under the button, with most of the menu to the
    // button's left, then nudged back inside the panel.
    const buttonCenter = buttonRect.left + buttonRect.width / 2;
    const left = Math.min(
      Math.max(boundsRect.left + edge, buttonCenter - menuWidth + 32),
      boundsRect.right - edge - menuWidth,
    );

    // Anchored by its bottom edge when it opens upward, so a taller page of
    // the menu (the calendar list) grows away from the button, not over it.
    setMoreOptionMenuPosition({
      ...(openUpward
        ? { bottom: window.innerHeight - buttonRect.top + gap }
        : { top: buttonRect.bottom + gap }),
      left,
      caretLeft: buttonCenter - left,
      maxHeight: Math.max(openUpward ? spaceAbove : spaceBelow, 160),
      openUpward,
    });

    // The page scrolling would leave the menu hanging off its button — but
    // the menu's own list scrolling (or resetting when it changes page) is
    // just the menu being used.
    const closeOnScroll = (e) => {
      if (menuEl.contains(e.target)) return;
      setIsMoreOptionOpen(false);
    };
    window.addEventListener("scroll", closeOnScroll, true);

    return () => window.removeEventListener("scroll", closeOnScroll, true);
  }, [isMoreOptionOpen]);

  return {
    isMoreOptionOpen,
    setIsMoreOptionOpen,
    moreOptionMenuPosition,
    moreOptionButtonRef,
    moreOptionMenuRef,
  };
}
