import { useEffect } from "react";

// The page-level focus/dismiss side effects that aren't really "navigation"
// but have to stay in sync with the same state: focusing the input on
// mount, stepping back one level at a time on Escape, closing the filter
// popover on an outside click, and refocusing the input whenever whatever
// held focus gets removed from the DOM.
export default function usePageDismissEffects({
  isFilterPanelOpen,
  setIsFilterPanelOpen,
  openEventKey,
  setOpenEventKey,
  openSeries,
  setOpenSeries,
  isSearching,
  query,
  setQuery,
  pushUndoSnapshot,
  onClose,
  inputRef,
  filterPanelRef,
  searchBoxRef,
}) {
  useEffect(() => {
    inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Window-level so it works even when focus has moved off the wrapper
  // (e.g. after removing a recent search). Escape backs out one level at a
  // time, same as the Back button: the filter popover first (it floats
  // above everything else), then an opened series, then a cleared query
  // back to the browse page, and only then does it close the page.
  useEffect(() => {
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      if (isFilterPanelOpen) {
        setIsFilterPanelOpen(false);
        inputRef.current?.focus();
      } else if (openEventKey) {
        setOpenEventKey(null);
        inputRef.current?.focus();
      } else if (openSeries) {
        setOpenSeries(null);
        inputRef.current?.focus();
      } else if (isSearching) {
        pushUndoSnapshot(query);
        setQuery("");
        inputRef.current?.focus();
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onEscape);

    return () => {
      window.removeEventListener("keydown", onEscape);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFilterPanelOpen, isSearching, onClose, openEventKey, openSeries, query]);

  // Closes the filter popover when a click lands outside both it and the
  // button that opens it — the standard "click away to dismiss" a floating
  // panel needs since it overlaps rather than pushes the content beneath
  // it.
  useEffect(() => {
    if (!isFilterPanelOpen) return;

    const onPointerDown = (e) => {
      if (
        filterPanelRef.current?.contains(e.target) ||
        // Covers the filter button, the query input, its chips, and the
        // clear/close buttons — a click anywhere in the search box itself
        // (not just the filter toggle) should never count as "outside", so
        // the user can keep editing the query while the panel stays open
        // instead of it closing out from under them.
        searchBoxRef.current?.contains(e.target) ||
        // DateRangeCalendar portals its popover straight into `.app` (to
        // escape this panel's own overflow clipping), which puts it outside
        // filterPanelRef's subtree — this marker is how it opts back out of
        // being treated as "outside click" here.
        e.target.closest?.("[data-filter-panel-popover]")
      ) {
        return;
      }
      setIsFilterPanelOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFilterPanelOpen]);

  // Collapsing or closing an expanded card — via Enter on it, a plain
  // click, the detail overlay's own Back button, clicking outside an
  // AlertOverlay-based popup, anything — unmounts whatever inside it
  // currently holds focus. Chasing every individual trigger for that one by
  // one is whack-a-mole (each has its own close handler, several layers
  // deep), so this reacts to the symptom directly: `focusout` bubbles even
  // across removed descendants, and a null relatedTarget means nothing else
  // claimed focus — i.e. it fell through to <body>, which is exactly what
  // silently breaks arrow-key navigation (only live while the input itself
  // is focused). This is on `document` rather than the page's own container
  // because overlays like AlertOverlay render via a portal to `.app` — a
  // DOM sibling subtree, not a descendant of this page — so their focusout
  // wouldn't otherwise bubble through it. The rAF lets whatever unmount/
  // remount is in flight settle first so this doesn't fight a focus call
  // that's already headed somewhere on purpose (e.g. expand-to-detail-card).
  useEffect(() => {
    const onFocusOut = (e) => {
      if (e.relatedTarget !== null) return;
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          inputRef.current?.focus();
        }
      });
    };

    document.addEventListener("focusout", onFocusOut);
    return () => document.removeEventListener("focusout", onFocusOut);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
