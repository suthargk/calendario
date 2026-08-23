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
    const gap = 6;

    const spaceBelow = boundsRect.bottom - buttonRect.bottom;
    const openUpward =
      spaceBelow < menuHeight + gap &&
      buttonRect.top - boundsRect.top > menuHeight + gap;

    setMoreOptionMenuPosition({
      top: openUpward
        ? buttonRect.top - menuHeight - gap
        : buttonRect.bottom + gap,
      left: Math.max(boundsRect.left + 8, buttonRect.right - menuWidth),
      openUpward,
    });

    const closeOnScroll = () => setIsMoreOptionOpen(false);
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
