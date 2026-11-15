import { useCallback, useEffect, useRef } from "react";

import {
  AUTOSCROLL_EDGE_PX,
  AUTOSCROLL_STEP_PX,
  MOUSE_THRESHOLD_PX,
  snap,
  SNAP_MINUTES,
  TOUCH_HOLD_MS,
  TOUCH_SLOP_PX,
} from "./useDragToCreate";

// How far the original cell fades while its ghost is dragged around.
const ORIGINAL_OPACITY = "0.35";

const DAY_MINUTES = 1440;
const dayStartOf = (minute) => Math.floor(minute / DAY_MINUTES) * DAY_MINUTES;

// Where a drag puts the event: moving keeps its length and slides it along
// the days shown; resizing keeps its start and moves its end. Snapped to the
// grid, kept inside the bounds, and never across midnight — each day is its
// own column, with nowhere to draw an event split between two.
const toRange = (current, minute, { min, max }) => {
  const delta = minute - current.grabMinute;

  if (current.mode === "resize") {
    const end = Math.min(
      Math.max(snap(current.end + delta), current.start + SNAP_MINUTES),
      max,
      dayStartOf(current.start) + DAY_MINUTES,
    );
    return { start: current.start, end };
  }

  const duration = current.end - current.start;
  let start = Math.min(Math.max(snap(current.start + delta), min), max - duration);
  const dayEnd = dayStartOf(start) + DAY_MINUTES;
  if (start + duration > dayEnd) {
    // Whichever side of midnight most of it is on.
    start = start + duration / 2 < dayEnd || dayEnd > max - duration ? dayEnd - duration : dayEnd;
  }
  return { start, end: start + duration };
};

const isSamePreview = (a, b) =>
  a === b ||
  (a &&
    b &&
    a.eventId === b.eventId &&
    a.mode === b.mode &&
    a.start === b.start &&
    a.end === b.end &&
    a.left === b.left &&
    a.width === b.width &&
    a.isCopy === b.isCopy);

// Same idea as useDragToCreate's store: the preview changes on every pointer
// move, and only the layer drawing it should re-render.
const createPreviewStore = () => {
  let value = null;
  const listeners = new Set();

  return {
    get: () => value,
    set: (next) => {
      if (isSamePreview(value, next)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

// Drag an event on the day timeline to a new time (or its end edge to a new
// length). Pressing a cell and letting go without moving is still a click
// that opens it; past the threshold (mouse) or after a short hold (touch)
// it's a drag, and letting go commits the new range.
//
// Cells opt in with `data-move-id` (the event id `getItem` looks up), and a
// `data-resize-handle` inside one resizes instead of moving. Holding Alt
// (Option on a Mac) while moving drags out a copy instead, leaving the event
// where it is. The caller maps pixels to time (`minuteAt(y, x)`: the offset
// inside the grid → minutes from the first day's midnight, so moving
// sideways can reach another day's column) and saves the result
// (`onCommit(item, start, end, { isCopy })`).
export default function useDragToMove({ enabled, gridRef, minuteAt, bounds, getItem, onCommit }) {
  const storeRef = useRef(null);
  if (!storeRef.current) storeRef.current = createPreviewStore();
  const store = storeRef.current;
  const drag = useRef(null);
  const frame = useRef(0);
  // The click that follows the release of a real drag must not open the event.
  const suppressClick = useRef(false);
  const isDraggingRef = useRef(false);

  const latest = useRef({});
  latest.current = { minuteAt, bounds, getItem, onCommit };

  const pointerMinute = useCallback((clientY, clientX) => {
    const rect = gridRef.current.getBoundingClientRect();
    return latest.current.minuteAt(clientY - rect.top, clientX - rect.left);
  }, [gridRef]);

  const stopAutoscroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };

  const setDraggingStyle = (current, isDragging) => {
    const element = gridRef.current;
    if (!element) return;
    element.style.cursor = isDragging
      ? current.mode === "resize"
        ? "ns-resize"
        : "grabbing"
      : "";
    element.classList.toggle("select-none", isDragging);
    // Hides the pinned "Now" bars and hover previews, as for drag-to-create.
    const scroller = element.closest(".overflow-auto");
    if (isDragging) scroller?.setAttribute("data-dragging", "true");
    else scroller?.removeAttribute("data-dragging");
    // A copy leaves the original as it is.
    current.cell.style.opacity = isDragging && !current.isCopy ? ORIGINAL_OPACITY : "";
  };

  // Ends the gesture, whether it's committed or dropped.
  const finish = (current) => {
    clearTimeout(current.holdTimer);
    stopAutoscroll();
    if (current.captured && gridRef.current?.hasPointerCapture?.(current.pointerId)) {
      gridRef.current.releasePointerCapture(current.pointerId);
    }
    if (current.engaged) setDraggingStyle(current, false);
    drag.current = null;
    isDraggingRef.current = false;
    store.set(null);
  };

  const cancel = useCallback(() => {
    const current = drag.current;
    if (!current) return;
    // Letting go after Escape isn't a click on the event either — the one
    // click that release produces (if any) is swallowed, nothing after it.
    if (current.engaged) {
      suppressClick.current = true;
      window.addEventListener(
        "pointerup",
        () =>
          setTimeout(() => {
            suppressClick.current = false;
          }),
        { once: true },
      );
    }
    finish(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (clientY, clientX = drag.current?.clientX) => {
    const current = drag.current;
    if (!current?.engaged) return;
    current.clientY = clientY;
    current.clientX = clientX;
    store.set({
      eventId: current.item.event.id,
      event: current.item.event,
      mode: current.mode,
      isCopy: current.isCopy,
      // Where the drag started, so the ghost can follow into another column.
      origin: current.start,
      ...toRange(current, pointerMinute(clientY, clientX), latest.current.bounds),
      left: current.left,
      width: current.width,
    });
  };

  // Alt pressed or let go mid-drag switches between moving and copying.
  const setCopy = (isCopy) => {
    const current = drag.current;
    if (!current || current.mode === "resize" || current.isCopy === isCopy) return;
    current.isCopy = isCopy;
    if (current.engaged) {
      current.cell.style.opacity = isCopy ? "" : ORIGINAL_OPACITY;
      update(current.clientY);
    }
  };

  // Near the list's top/bottom edge, keep scrolling it and re-reading the time
  // under the pointer as the content moves.
  const autoscroll = () => {
    const current = drag.current;
    if (!current?.engaged) return;
    const { scroller } = current;
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      if (current.clientY < rect.top + AUTOSCROLL_EDGE_PX) {
        scroller.scrollTop -= AUTOSCROLL_STEP_PX;
      } else if (current.clientY > rect.bottom - AUTOSCROLL_EDGE_PX) {
        scroller.scrollTop += AUTOSCROLL_STEP_PX;
      }
    }
    update(current.clientY);
    frame.current = requestAnimationFrame(autoscroll);
  };

  const engage = (clientY, clientX) => {
    const current = drag.current;
    if (!current || current.engaged) return;
    current.engaged = true;
    isDraggingRef.current = true;
    // Captured only now, not on press: capturing straight away would move the
    // click off the cell, and a plain click has to keep opening it.
    gridRef.current.setPointerCapture(current.pointerId);
    current.captured = true;
    // The ghost starts exactly over the cell and keeps its column.
    const gridRect = gridRef.current.getBoundingClientRect();
    const cellRect = current.cell.getBoundingClientRect();
    current.left = cellRect.left - gridRect.left;
    current.width = cellRect.width;
    setDraggingStyle(current, true);
    update(clientY, clientX ?? current.clientX);
    frame.current = requestAnimationFrame(autoscroll);
  };

  const onPointerDown = (event) => {
    if (!enabled || event.isPrimary === false) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // Cmd/Ctrl-click picks the event for the selection (see useEventSelection).
    if (event.metaKey || event.ctrlKey) return;
    // Whatever a cancelled drag left to swallow is stale by the next press.
    suppressClick.current = false;
    const cell = event.target.closest("[data-move-id]");
    const item = cell && latest.current.getItem(cell.dataset.moveId);
    if (!item) return;
    cancel();

    drag.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      originX: event.clientX,
      originY: event.clientY,
      clientY: event.clientY,
      clientX: event.clientX,
      mode: event.target.closest("[data-resize-handle]") ? "resize" : "move",
      item,
      cell,
      start: item.start,
      end: item.end,
      // Unsnapped, so the event follows the pointer from wherever it was
      // grabbed rather than jumping to put its start under it.
      grabMinute: pointerMinute(event.clientY, event.clientX),
      scroller: gridRef.current.closest(".overflow-auto"),
      engaged: false,
      captured: false,
      holdTimer: 0,
    };
    drag.current.isCopy = event.altKey && drag.current.mode === "move";

    if (event.pointerType !== "mouse") {
      drag.current.holdTimer = setTimeout(() => engage(drag.current?.clientY), TOUCH_HOLD_MS);
    }
  };

  const onPointerMove = (event) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;

    if (!current.engaged) {
      const moved = Math.hypot(event.clientX - current.originX, event.clientY - current.originY);
      if (current.pointerType !== "mouse") {
        // Swiped before the hold finished: it's a scroll.
        if (moved > TOUCH_SLOP_PX) cancel();
        return;
      }
      if (moved < MOUSE_THRESHOLD_PX) return;
      engage(event.clientY, event.clientX);
    }

    setCopy(event.altKey);
    update(event.clientY, event.clientX);
  };

  const onPointerUp = (event) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;

    if (!current.engaged) {
      // Never became a drag: the click goes on to open the event.
      finish(current);
      return;
    }

    const range = toRange(
      current,
      pointerMinute(event.clientY, event.clientX),
      latest.current.bounds,
    );
    const { isCopy } = current;
    finish(current);
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    });
    // A copy is made even where the original is: that's asking for a second one.
    if (isCopy || range.start !== current.start || range.end !== current.end) {
      latest.current.onCommit(current.item, range.start, range.end, { isCopy });
    }
  };

  const onClickCapture = (event) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  // Escape puts the event back where it was; Alt switches to (or back from)
  // dragging a copy, even while the pointer rests.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && drag.current) {
        event.preventDefault();
        cancel();
      }
      if (event.key === "Alt" && drag.current) setCopy(true);
    };
    const onKeyUp = (event) => {
      if (event.key === "Alt" && drag.current) setCopy(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancel]);

  // Once a touch drag is running, the list must not scroll under the finger.
  useEffect(() => {
    const element = gridRef.current;
    if (!element) return undefined;
    const onTouchMove = (event) => {
      if (isDraggingRef.current) event.preventDefault();
    };
    element.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => element.removeEventListener("touchmove", onTouchMove);
  });

  useEffect(() => cancel, [cancel]);

  return {
    moveStore: store,
    moveHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancel,
      onClickCapture,
    },
  };
}
