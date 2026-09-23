import { useLayoutEffect, useRef, useState } from "react";

// Minimum breathing room (px) kept between the popover and the app's own
// edges when the trigger row sits near either side.
const EDGE_MARGIN = 8;
// The popover's rendered height is fixed regardless of locale or which dates
// are selected — MonthGrid always lays out the same 6 rows plus one weekday
// header row and the month title bar. Measured empirically at ~229px; kept
// as a constant (rather than measuring the mounted popover) since there's
// nothing variable here to actually measure — the position needs to be
// decided in the same tick the popover starts rendering, before a ref to it
// would exist anyway.
const ESTIMATED_POPOVER_HEIGHT = 236;

// Anchors the popover to the trigger row's current on-screen position,
// expressed relative to `.app` (the portal target, itself the
// position:relative element every coordinate here is measured against).
// Re-run on open, on resize, and on scroll — scroll events don't bubble but
// do reach a capture-phase window listener from any scrollable ancestor,
// which is exactly the case here (FilterPanel's tab content scrolls
// independently of the page).
export default function useDateRangePopoverPosition(activeField) {
  const rowRef = useRef(null);
  const [popoverRect, setPopoverRect] = useState(null); // { top, left, width }

  const measurePosition = () => {
    const rowEl = rowRef.current;
    const appEl = document.querySelector(".app");
    if (!rowEl || !appEl) return;

    const rowRect = rowEl.getBoundingClientRect();
    const appRect = appEl.getBoundingClientRect();
    const left = Math.min(
      Math.max(EDGE_MARGIN, rowRect.left - appRect.left),
      appRect.width - rowRect.width - EDGE_MARGIN
    );

    const spaceBelow = appRect.bottom - rowRect.bottom;
    const spaceAbove = rowRect.top - appRect.top;
    // Prefer opening below (natural reading direction); flip above only
    // when there isn't room below and there's more room above — same
    // heuristic the shared AnchoredPopover already uses for its own menu placement.
    const openAbove =
      spaceBelow < ESTIMATED_POPOVER_HEIGHT + EDGE_MARGIN &&
      spaceAbove > spaceBelow;

    setPopoverRect({
      top: openAbove
        ? Math.max(
            EDGE_MARGIN,
            rowRect.top - appRect.top - ESTIMATED_POPOVER_HEIGHT - 6
          )
        : rowRect.bottom - appRect.top + 6,
      left,
      width: rowRect.width,
    });
  };

  useLayoutEffect(() => {
    if (!activeField) return undefined;
    measurePosition();
    window.addEventListener("resize", measurePosition);
    window.addEventListener("scroll", measurePosition, true);
    return () => {
      window.removeEventListener("resize", measurePosition);
      window.removeEventListener("scroll", measurePosition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeField]);

  return { rowRef, popoverRect };
}
