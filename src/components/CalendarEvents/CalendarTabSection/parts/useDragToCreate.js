import { useCallback, useEffect, useRef } from "react";

export const SNAP_MINUTES = 15;
// A mouse press turns into a drag after this much movement; anything less is
// still a plain click.
export const MOUSE_THRESHOLD_PX = 4;
// Touch has to survive scrolling, so a drag only starts after a short hold
// (and a swipe before that is left alone to scroll the list).
export const TOUCH_HOLD_MS = 300;
export const TOUCH_SLOP_PX = 8;
export const AUTOSCROLL_EDGE_PX = 28;
export const AUTOSCROLL_STEP_PX = 10;
// Holding the pointer at the very bottom (top) of the day, once the list can't
// scroll any further, keeps pushing the end (start) into the next (previous)
// day: a step every EXTEND_SLOW_MS at first, then faster after EXTEND_FAST_AFTER_MS.
const EXTEND_SLOW_MS = 160;
const EXTEND_FAST_MS = 70;
const EXTEND_FAST_AFTER_MS = 1000;
const MAX_EXTEND_MINUTES = 24 * 60;
// A double click creates a slot this long, starting where you clicked.
const DOUBLE_CLICK_MINUTES = 30;
// How long the released range settles into place before the sheet opens.
const RELEASE_SETTLE_MS = 180;
// How long the finished selection stays on screen while the sheet opens.
const SELECTED_LINGER_MS = 700;

export const snap = (minute) => Math.round(minute / SNAP_MINUTES) * SNAP_MINUTES;

// Turns "pressed at a, released at b" into an ordered, snapped range inside
// the bounds — dragging up or down gives the same range, and a drag that ends
// on the snap it started on still yields one 15-minute slot.
const toRange = (from, to, { min, max }) => {
  min -= MAX_EXTEND_MINUTES;
  max += MAX_EXTEND_MINUTES;
  let start = Math.min(from, to);
  let end = Math.max(from, to);
  if (start === end) {
    if (to >= from) end = Math.min(start + SNAP_MINUTES, max);
    else start = Math.max(end - SNAP_MINUTES, min);
  }
  return { start, end };
};

// Drag-to-create on the day timeline: press an empty spot, drag vertically,
// release to get the snapped range. This hook owns only the gesture and its
// state; the caller maps pixels to time (`minuteAt`) and decides what to do
// with the finished range (`onCommit`).
//
// A range can run past midnight (or before 12 AM) — minutes are then beyond
// the day's 0..1440 — so the caller must handle values outside `bounds`.
//
// state: idle (selection === null) → pressed → dragging → selected (briefly) → idle,
// or → cancelled (a plain click, Escape, pointer leaving the list sideways,
// browser cancel) → idle.
const isSameSelection = (a, b) =>
  a === b ||
  (a &&
    b &&
    a.phase === b.phase &&
    a.start === b.start &&
    a.end === b.end &&
    a.anchor === b.anchor &&
    a.edge === b.edge &&
    a.pointerY === b.pointerY);

// The selection lives outside React state: it changes on every pointer move,
// and re-rendering the whole timeline (every card) for that makes the drag
// stutter. Only the small component subscribed to the store re-renders.
const createSelectionStore = () => {
  let value = null;
  const listeners = new Set();

  return {
    get: () => value,
    set: (next) => {
      if (isSameSelection(value, next)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

export default function useDragToCreate({
  enabled,
  gridRef,
  // px inside the grid, from its left edge, before which presses are ignored
  // (the hour labels)
  insetLeft,
  // pointer offset within the grid (px, from its top) → minute in the day
  minuteAt,
  bounds,
  onCommit,
}) {
  const storeRef = useRef(null);
  if (!storeRef.current) storeRef.current = createSelectionStore();
  const store = storeRef.current;
  const setSelection = store.set;
  const drag = useRef(null);
  const frame = useRef(0);
  const lingerTimer = useRef(0);
  // The commit waiting out the release's settle (see RELEASE_SETTLE_MS).
  const pendingCommit = useRef(null);
  // Read by the (non-React) touchmove listener below.
  const isDraggingRef = useRef(false);

  const latest = useRef({});
  latest.current = { minuteAt, bounds, onCommit };

  const clampSnap = (minute) => {
    const { min, max } = latest.current.bounds;
    return Math.min(Math.max(snap(minute), min), max);
  };

  const minuteFromPointer = useCallback((clientY) => {
    const rect = gridRef.current.getBoundingClientRect();
    return clampSnap(latest.current.minuteAt(clientY - rect.top));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridRef]);

  // Shows the released range as "selected", lets it settle, then hands it to
  // `onCommit` and keeps it up a little longer while the sheet opens.
  const finish = (start, end, anchor, pointerY) => {
    clearTimeout(lingerTimer.current);
    clearTimeout(pendingCommit.current?.timer);
    setSelection({ phase: "selected", start, end, anchor, edge: 0, pointerY });
    const { onCommit: commit } = latest.current;
    const run = () => {
      pendingCommit.current = null;
      commit(start, end);
    };
    pendingCommit.current = {
      run,
      timer: setTimeout(() => {
        run();
        lingerTimer.current = setTimeout(() => setSelection(null), SELECTED_LINGER_MS);
      }, RELEASE_SETTLE_MS),
    };
  };

  // A new press while the last range is still settling: open that one now
  // rather than dropping it.
  const flushPendingCommit = () => {
    const pending = pendingCommit.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.run();
  };

  const stopAutoscroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };

  // Straight on the DOM for the same reason as the store: no re-render.
  const setDraggingStyle = (isDragging) => {
    const element = gridRef.current;
    if (!element) return;
    element.style.cursor = isDragging ? "ns-resize" : "";
    element.classList.toggle("select-none", isDragging);
    // Lets the pinned "Now" bars get out of the way (see NowPin) while dragging.
    const scroller = element.closest(".overflow-auto");
    if (isDragging) scroller?.setAttribute("data-dragging", "true");
    else scroller?.removeAttribute("data-dragging");
  };

  const cancel = useCallback(() => {
    const current = drag.current;
    if (!current) return;
    clearTimeout(current.holdTimer);
    stopAutoscroll();
    if (current.captured && gridRef.current?.hasPointerCapture?.(current.pointerId)) {
      gridRef.current.releasePointerCapture(current.pointerId);
    }
    drag.current = null;
    isDraggingRef.current = false;
    setDraggingStyle(false);
    setSelection(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridRef]);

  // The time under the pointer, plus any overflow into the neighboring day
  // (only while the pointer is pinned at that edge of the grid).
  const resolveEnd = (current, clientY) => {
    const { min, max } = latest.current.bounds;
    const end = minuteFromPointer(clientY);
    if (current.extra > 0 && end === max) return end + current.extra;
    if (current.extra < 0 && end === min) return end + current.extra;
    return end;
  };

  // +1 at the bottom edge, -1 at the top edge — but only once the list is
  // scrolled all the way there, otherwise it's autoscroll's job.
  const getExtendDirection = (current) => {
    const scroller = current.scroller;
    if (!scroller) return 0;
    const rect = scroller.getBoundingClientRect();
    const grid = gridRef.current.getBoundingClientRect();
    const atBottom =
      scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
    // Past the end of the day counts too, not only the list's own edge zone —
    // the list has padding below the grid, and that gap shouldn't be a dead spot.
    if (atBottom && (current.clientY > rect.bottom - AUTOSCROLL_EDGE_PX || current.clientY > grid.bottom)) {
      return 1;
    }
    if (scroller.scrollTop <= 0 && (current.clientY < rect.top + AUTOSCROLL_EDGE_PX || current.clientY < grid.top)) {
      return -1;
    }
    return 0;
  };

  const updateExtension = (current, elapsed) => {
    const direction = getExtendDirection(current);
    current.edge = direction;
    if (!direction) {
      current.holdMs = 0;
      current.extra = 0;
      return;
    }
    current.holdMs += elapsed;
    const slowSteps = Math.min(current.holdMs, EXTEND_FAST_AFTER_MS) / EXTEND_SLOW_MS;
    const fastSteps = Math.max(current.holdMs - EXTEND_FAST_AFTER_MS, 0) / EXTEND_FAST_MS;
    const steps = Math.floor(slowSteps + fastSteps);
    current.extra =
      direction * Math.min(steps * SNAP_MINUTES, MAX_EXTEND_MINUTES);
  };

  const update = (clientY) => {
    const current = drag.current;
    if (!current?.engaged) return;
    current.clientY = clientY;
    const end = resolveEnd(current, clientY);
    setSelection({
      phase: "dragging",
      ...toRange(current.startMinute, end, latest.current.bounds),
      // For the "hold to continue" hint: which edge the pointer is parked at,
      // and where it is in the grid.
      // Where the drag began — the handle is drawn there.
      anchor: current.startMinute,
      edge: current.edge,
      pointerY: Math.round(clientY - gridRef.current.getBoundingClientRect().top),
    });
  };

  // While the pointer sits near the list's top/bottom edge, keep scrolling it
  // (and re-reading the time under the pointer as the content moves).
  const autoscroll = () => {
    const current = drag.current;
    if (!current?.engaged) return;
    const scroller = current.scroller;
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      if (current.clientY < rect.top + AUTOSCROLL_EDGE_PX) {
        scroller.scrollTop -= AUTOSCROLL_STEP_PX;
      } else if (current.clientY > rect.bottom - AUTOSCROLL_EDGE_PX) {
        scroller.scrollTop += AUTOSCROLL_STEP_PX;
      }
    }
    const now = performance.now();
    updateExtension(current, now - (current.lastTick ?? now));
    current.lastTick = now;
    update(current.clientY);
    frame.current = requestAnimationFrame(autoscroll);
  };

  const engage = (event) => {
    const current = drag.current;
    if (!current || current.engaged) return;
    current.engaged = true;
    isDraggingRef.current = true;
    setDraggingStyle(true);
    if (!current.captured) {
      gridRef.current.setPointerCapture(current.pointerId);
      current.captured = true;
    }
    update(event?.clientY ?? current.clientY);
    frame.current = requestAnimationFrame(autoscroll);
  };

  const isOnEmptySpace = (event) => {
    if (!enabled || event.isPrimary === false) return false;
    // Mouse events (pointerType undefined on mousedown) need the left button.
    if (event.pointerType !== "touch" && event.pointerType !== "pen" && event.button !== 0) {
      return false;
    }
    // Cards, cluster cells and links keep their own click behavior.
    if (event.target.closest("button, a, [data-timeline-item]")) return false;
    const rect = gridRef.current.getBoundingClientRect();
    return event.clientX >= rect.left + insetLeft;
  };

  const onPointerDown = (event) => {
    if (!isOnEmptySpace(event)) return;
    cancel();
    flushPendingCommit();
    clearTimeout(lingerTimer.current);

    const isTouch = event.pointerType !== "mouse";
    drag.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      originX: event.clientX,
      originY: event.clientY,
      clientY: event.clientY,
      startMinute: minuteFromPointer(event.clientY),
      scroller: gridRef.current.closest(".overflow-auto"),
      engaged: false,
      captured: false,
      holdTimer: 0,
      extra: 0,
      edge: 0,
      holdMs: 0,
      lastTick: null,
    };

    // A faint marker at the time pressed, until the drag starts (or the press
    // turns out to be a click or a scroll).
    const { startMinute } = drag.current;
    setSelection({
      phase: "pressed",
      start: startMinute,
      end: startMinute,
      anchor: startMinute,
      edge: 0,
      pointerY: Math.round(event.clientY - gridRef.current.getBoundingClientRect().top),
    });

    if (isTouch) {
      const current = drag.current;
      current.holdTimer = setTimeout(() => engage(), TOUCH_HOLD_MS);
    } else {
      // Capture straight away so the drag keeps reporting when the pointer
      // leaves the grid.
      gridRef.current.setPointerCapture(event.pointerId);
      drag.current.captured = true;
    }
  };

  // Stops the browser starting a text selection under the drag.
  const onMouseDown = (event) => {
    if (isOnEmptySpace(event)) event.preventDefault();
  };

  // Double click on empty timeline: a half-hour event from the clicked time,
  // straight into the create sheet — no drag needed.
  const onDoubleClick = (event) => {
    if (!isOnEmptySpace(event)) return;
    cancel();

    const { max } = latest.current.bounds;
    const start = Math.min(minuteFromPointer(event.clientY), max - SNAP_MINUTES);
    finish(
      start,
      start + DOUBLE_CLICK_MINUTES,
      start,
      Math.round(event.clientY - gridRef.current.getBoundingClientRect().top),
    );
  };

  const onPointerMove = (event) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;

    const moved = Math.hypot(
      event.clientX - current.originX,
      event.clientY - current.originY,
    );

    if (!current.engaged) {
      if (current.pointerType !== "mouse") {
        // Swiped before the hold finished: it's a scroll, not a drag.
        if (moved > TOUCH_SLOP_PX) cancel();
        return;
      }
      if (moved < MOUSE_THRESHOLD_PX) return;
      engage(event);
    }

    // Drifting off to the side abandons the drag. Going further up or down
    // past the list does not: that's just holding at the edge (the footer
    // strip below the list is right where the pointer ends up), and it keeps
    // extending.
    const scroller = current.scroller;
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right) {
        cancel();
        return;
      }
    }

    update(event.clientY);
  };

  const onPointerUp = (event) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;

    if (!current.engaged) {
      // Never became a drag: an ordinary click on the timeline.
      cancel();
      return;
    }

    const end = resolveEnd(current, event.clientY);
    const range = toRange(current.startMinute, end, latest.current.bounds);

    clearTimeout(current.holdTimer);
    stopAutoscroll();
    if (gridRef.current?.hasPointerCapture?.(current.pointerId)) {
      gridRef.current.releasePointerCapture(current.pointerId);
    }
    drag.current = null;
    isDraggingRef.current = false;
    setDraggingStyle(false);

    finish(
      range.start,
      range.end,
      current.startMinute,
      Math.round(event.clientY - gridRef.current.getBoundingClientRect().top),
    );
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || !store.get()) return;
      event.preventDefault();
      clearTimeout(lingerTimer.current);
      // Still settling: it never reached the sheet, so Escape drops it.
      clearTimeout(pendingCommit.current?.timer);
      pendingCommit.current = null;
      cancel();
      // After release there's no drag left to cancel, only the lingering box.
      setSelection(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancel]);

  // Once a touch drag is running, the page must not scroll under the finger.
  // React's touchmove is passive, so this needs a native listener.
  useEffect(() => {
    const element = gridRef.current;
    if (!element) return undefined;
    const onTouchMove = (event) => {
      if (isDraggingRef.current) event.preventDefault();
    };
    element.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => element.removeEventListener("touchmove", onTouchMove);
  });

  useEffect(
    () => () => {
      gridRef.current?.closest(".overflow-auto")?.removeAttribute("data-dragging");
      clearTimeout(lingerTimer.current);
      clearTimeout(pendingCommit.current?.timer);
      clearTimeout(drag.current?.holdTimer);
      stopAutoscroll();
    },
    [],
  );

  return {
    selectionStore: store,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancel,
      onMouseDown,
      onDoubleClick,
    },
  };
}
