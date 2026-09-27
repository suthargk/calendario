import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { animate, useReducedMotion } from "framer-motion";

import {
  HOUR_PX_BY_ZOOM,
  updateTimelinePrefs,
  ZOOM_LEVELS,
} from "../../../Setting/Appearance/timelinePrefs";

// Wheel travel (deltaY) per zoom step. A trackpad pinch arrives as many small
// ctrl+wheel events, a mouse wheel notch as one large one; both add up here.
const STEP_DELTA = 50;
const ZOOM_TRANSITION = { duration: 0.22, ease: [0.16, 1, 0.3, 1] };

// The timeline's scale (px per minute) for a zoom level, eased from the old
// one to the new over a moment whenever the level changes, so the grid grows
// or shrinks smoothly instead of jumping. The first value is used as is.
export const useZoomScale = (zoom) => {
  const target = HOUR_PX_BY_ZOOM[zoom] / 60;
  const [scale, setScale] = useState(target);
  const current = useRef(target);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (current.current === target) return undefined;
    if (shouldReduceMotion) {
      current.current = target;
      setScale(target);
      return undefined;
    }
    // From wherever it is now — mid-way through the last step, if the wheel
    // is still going.
    const controls = animate(current.current, target, {
      ...ZOOM_TRANSITION,
      onUpdate: (value) => {
        current.current = value;
        setScale(value);
      },
    });
    return () => controls.stop();
  }, [target, shouldReduceMotion]);

  return scale;
};

// Ctrl/Cmd + wheel (or a trackpad pinch, which the browser reports the same
// way) over the timeline steps through the zoom levels instead of zooming the
// page. The time under the pointer stays under the pointer the whole way, as
// the scale (`perMinute`, from useZoomScale) eases to the new level.
export default function useTimelineZoom({ gridRef, zoom, perMinute }) {
  const pending = useRef(null);
  const travel = useRef(0);
  const latestZoom = useRef(zoom);
  latestZoom.current = zoom;

  useEffect(() => {
    const scroller = gridRef.current?.closest(".overflow-auto");
    if (!scroller) return undefined;

    const onWheel = (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      const grid = gridRef.current;
      if (!grid) return;
      event.preventDefault();

      travel.current += event.deltaY;
      if (Math.abs(travel.current) < STEP_DELTA) return;
      const direction = travel.current < 0 ? 1 : -1; // wheel up / pinch out: zoom in
      travel.current = 0;

      const index = ZOOM_LEVELS.indexOf(latestZoom.current);
      const nextIndex = Math.min(Math.max(index + direction, 0), ZOOM_LEVELS.length - 1);
      if (nextIndex === index) return;

      const gridRect = grid.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      pending.current = {
        pointerY: event.clientY - scrollerRect.top,
        gridY: event.clientY - gridRect.top,
        gridTop: gridRect.top - scrollerRect.top + scroller.scrollTop,
        height: gridRect.height,
        target: HOUR_PX_BY_ZOOM[ZOOM_LEVELS[nextIndex]] / 60,
      };
      updateTimelinePrefs({ zoom: ZOOM_LEVELS[nextIndex] });
    };

    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [gridRef]);

  // Every frame of the scale's easing: scroll so the same time is back under
  // the pointer. The time → y mapping is a plain scale either way the day
  // runs, so the pointer's offset in the grid just scales too.
  useLayoutEffect(() => {
    const anchor = pending.current;
    const grid = gridRef.current;
    const scroller = grid?.closest(".overflow-auto");
    if (!anchor || !scroller) return;
    const scale = grid.getBoundingClientRect().height / anchor.height;
    scroller.scrollTop = anchor.gridTop + anchor.gridY * scale - anchor.pointerY;
    if (perMinute === anchor.target) pending.current = null;
  }, [perMinute, gridRef]);
}
