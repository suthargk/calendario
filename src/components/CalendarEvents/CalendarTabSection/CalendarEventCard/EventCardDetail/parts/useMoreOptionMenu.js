import { useCallback, useLayoutEffect, useRef, useState } from "react";

// The card lives inside CalendarListSection's `overflow-auto` list, so a
// menu positioned relative to the card gets clipped whenever the card sits
// near the bottom of that scroll area. Position it against the `.app`
// panel bounds instead (its actual clipping boundary) and flip it above
// the trigger button when there isn't room below. `openAt({ x, y })` opens it
// at a point instead (a right-click), with no caret.
export default function useMoreOptionMenu() {
  const [isMoreOptionOpen, setIsOpen] = useState(false);
  const [anchorPoint, setAnchorPoint] = useState(null);
  const [moreOptionMenuPosition, setMoreOptionMenuPosition] = useState(null);
  const moreOptionButtonRef = useRef(null);
  const moreOptionMenuRef = useRef(null);

  const setIsMoreOptionOpen = useCallback((isOpen) => {
    setAnchorPoint(null);
    setIsOpen(isOpen);
  }, []);
  const openAt = useCallback((point) => {
    setAnchorPoint(point);
    setIsOpen(true);
  }, []);

  useLayoutEffect(() => {
    if (!isMoreOptionOpen) return;

    const buttonEl = moreOptionButtonRef.current;
    const menuEl = moreOptionMenuRef.current;
    if (!menuEl || (!buttonEl && !anchorPoint)) return;

    const appEl = document.querySelector(".app");
    const boundsRect = appEl
      ? appEl.getBoundingClientRect()
      : {
          top: 0,
          bottom: window.innerHeight,
          left: 0,
          right: window.innerWidth,
        };

    const buttonRect = anchorPoint
      ? {
          top: anchorPoint.y,
          bottom: anchorPoint.y,
          left: anchorPoint.x,
          width: 0,
        }
      : buttonEl.getBoundingClientRect();
    const menuHeight = menuEl.offsetHeight;
    const menuWidth = menuEl.offsetWidth;
    const gap = anchorPoint ? 2 : 10;
    const edge = 8;

    const spaceBelow = boundsRect.bottom - buttonRect.bottom - gap - edge;
    const spaceAbove = buttonRect.top - boundsRect.top - gap - edge;
    const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    // Hung so its caret sits under the button, with most of the menu to the
    // button's left, then nudged back inside the panel.
    // At a point, it starts there and runs right, like any context menu.
    const buttonCenter = buttonRect.left + buttonRect.width / 2;
    const left = Math.min(
      Math.max(
        boundsRect.left + edge,
        anchorPoint ? anchorPoint.x : buttonCenter - menuWidth + 32,
      ),
      boundsRect.right - edge - menuWidth,
    );

    // At a point, it slides up as far as it must to fit in the panel, like
    // any context menu, rather than flipping over the pointer.
    if (anchorPoint) {
      const fullHeight = boundsRect.bottom - boundsRect.top - edge * 2;
      setMoreOptionMenuPosition({
        top: Math.max(
          boundsRect.top + edge,
          Math.min(anchorPoint.y + gap, boundsRect.bottom - edge - menuHeight),
        ),
        left,
        caretLeft: 0,
        maxHeight: fullHeight,
        openUpward: false,
        atPoint: true,
      });
    } else {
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
    }

    // The page scrolling would leave the menu hanging off its button — but
    // the menu's own list scrolling (or resetting when it changes page) is
    // just the menu being used. Opened by a right-click, the card it belongs
    // to has usually just opened, and the list scrolls it into view: give
    // that a moment before a scroll counts.
    const openedAt = Date.now();
    const closeOnScroll = (e) => {
      if (menuEl.contains(e.target)) return;
      if (anchorPoint && Date.now() - openedAt < 600) return;
      setIsOpen(false);
    };
    window.addEventListener("scroll", closeOnScroll, true);

    return () => window.removeEventListener("scroll", closeOnScroll, true);
  }, [isMoreOptionOpen, anchorPoint]);

  return {
    isMoreOptionOpen,
    setIsMoreOptionOpen,
    openAt,
    moreOptionMenuPosition,
    moreOptionButtonRef,
    moreOptionMenuRef,
  };
}
