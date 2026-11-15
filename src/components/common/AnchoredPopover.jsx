import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { motion, useIsPresent } from "framer-motion";

// Breathing room kept between the popover and the app's edges, and the gap
// between it and the chip it hangs from.
const EDGE_MARGIN = 8;
const ANCHOR_GAP = 6;
const DEFAULT_WIDTH = 248;

const HIDDEN = { opacity: 0, scale: 0.94 };
const SHOWN = { opacity: 1, scale: 1 };

// A floating panel anchored under (or, with no room below, over) a chip —
// the same pattern the search filter's custom range uses. Portaled into
// `.app` rather than rendered in place because the chip sits inside the
// sheet's scrolling body, which would clip it. Coordinates are relative to
// `.app`, the position:relative element it portals into.
const AnchoredPopover = ({
  anchorRef,
  label,
  onClose,
  width = DEFAULT_WIDTH,
  children,
}) => {
  const popoverRef = useRef(null);
  const [position, setPosition] = useState(null);
  // False while the exit animation plays: the popover is still mounted but
  // must not swallow clicks meant for whatever is behind it.
  const isPresent = useIsPresent();
  const appEl = document.querySelector(".app");

  const measure = () => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover || !appEl) return;

    const anchorRect = anchor.getBoundingClientRect();
    const appRect = appEl.getBoundingClientRect();
    const height = popover.offsetHeight;

    const left = Math.min(
      Math.max(EDGE_MARGIN, anchorRect.left - appRect.left),
      appRect.width - width - EDGE_MARGIN,
    );
    const spaceBelow = appRect.bottom - anchorRect.bottom;
    const spaceAbove = anchorRect.top - appRect.top;
    const openAbove = spaceBelow < height + EDGE_MARGIN && spaceAbove > spaceBelow;
    const top = openAbove
      ? Math.max(EDGE_MARGIN, anchorRect.top - appRect.top - height - ANCHOR_GAP)
      : anchorRect.bottom - appRect.top + ANCHOR_GAP;

    setPosition({ top, left, openAbove });
  };

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    // Scroll events don't bubble, but a capture-phase window listener still
    // sees them from any scrolling ancestor — the sheet body, here.
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape closes just the popover; the sheet's own Escape handler stands
  // down while one is open (see CreateEvent/index.jsx).
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  if (!appEl) return null;

  return createPortal(
    <>
      <div
        data-anchored-popover
        aria-hidden="true"
        className={`absolute inset-0 z-40 ${isPresent ? "" : "pointer-events-none"}`}
        onClick={onClose}
      />
      <motion.div
        ref={popoverRef}
        role="dialog"
        aria-label={label}
        data-anchored-popover
        // Rendered once invisibly to be measured, then faded and scaled in
        // from the corner nearest the chip it hangs from.
        initial={HIDDEN}
        animate={position ? SHOWN : HIDDEN}
        exit={HIDDEN}
        transition={{ duration: 0.16, ease: "easeOut" }}
        style={{
          position: "absolute",
          top: position?.top ?? 0,
          left: position?.left ?? 0,
          width,
          transformOrigin: position?.openAbove ? "bottom left" : "top left",
        }}
        className="z-50 select-none rounded-lg border border-gray-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
      >
        {children}
      </motion.div>
    </>,
    appEl,
  );
};

export default AnchoredPopover;
