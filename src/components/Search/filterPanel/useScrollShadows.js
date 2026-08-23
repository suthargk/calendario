import { useEffect, useRef, useState } from "react";

// Fixed height (max-h-[65vh]) plus a bunch of per-tab content of varying
// length means the active tab's own body is often taller than the space
// available for it, scrolling internally — with nothing else on screen
// hinting that (no visible scrollbar on most trackpads/touch devices, and
// the content just stops at a hard edge that looks the same whether
// there's more below or not). These two track whether there's currently
// more content hidden above/below the visible scroll window, to fade in a
// gradient at that edge as the one honest signal: "space cut off here,
// keep scrolling."
export default function useScrollShadows(activeTab) {
  const [showTopScrollShadow, setShowTopScrollShadow] = useState(false);
  const [showBottomScrollShadow, setShowBottomScrollShadow] = useState(false);
  const scrollContentRef = useRef(null);

  const updateScrollShadows = () => {
    const el = scrollContentRef.current;
    if (!el) return;
    setShowTopScrollShadow(el.scrollTop > 1);
    setShowBottomScrollShadow(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  };

  useEffect(() => {
    const el = scrollContentRef.current;
    if (!el) return;
    // A tab switch swaps in entirely different content — start scrolled to
    // the top rather than carrying over the previous tab's scroll offset,
    // and recompute since whether the new content overflows at all can
    // differ from the last tab's. The ResizeObserver catches every other
    // reason the content's rendered height can change without switching
    // tabs (the Review tab's "+N more filters" expanding, the custom date
    // range's picker popover appearing, ...) without needing to hook each
    // of those individually.
    el.scrollTop = 0;
    updateScrollShadows();
    const observer = new ResizeObserver(updateScrollShadows);
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  return {
    showTopScrollShadow,
    showBottomScrollShadow,
    scrollContentRef,
    updateScrollShadows,
  };
}
