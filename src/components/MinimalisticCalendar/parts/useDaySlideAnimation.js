import { useLayoutEffect, useRef } from "react";

import dayjs from "dayjs";
import { animate, useMotionValue, useReducedMotion } from "framer-motion";

import { CELL_WIDTH, MAX_SLIDE_CELLS } from "./stripConstants";

// Slide the re-centered strip from where the previous selection was
// standing, so stepping between days reads as one continuous motion. Any
// selection change animates: neighbor steps slide their true distance,
// longer jumps are clamped to MAX_SLIDE_CELLS.
export default function useDaySlideAnimation({ currentDate, currentMonth, currentYear }) {
  const shouldReduceMotion = useReducedMotion();
  const slideX = useMotionValue(0);
  const prevSelectedRef = useRef(null);

  // Must run before paint, otherwise the re-centered strip flashes for a
  // frame before the offset is applied.
  useLayoutEffect(() => {
    const prev = prevSelectedRef.current;
    prevSelectedRef.current = {
      date: currentDate,
      month: currentMonth,
      year: currentYear,
    };

    if (!prev || shouldReduceMotion) return;

    const dayDiff = dayjs(
      new Date(currentYear, currentMonth, currentDate)
    ).diff(dayjs(new Date(prev.year, prev.month, prev.date)), "day");

    if (!dayDiff) return;

    const stepDelta = Math.max(
      -MAX_SLIDE_CELLS,
      Math.min(MAX_SLIDE_CELLS, dayDiff)
    );

    // jump(), not set(): set() records the offset as one frame of movement,
    // and the spring inherits that huge synthetic velocity and overshoots
    // outward before returning.
    slideX.jump(slideX.get() + stepDelta * CELL_WIDTH);
    animate(slideX, 0, { type: "spring", stiffness: 400, damping: 35 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDate, currentMonth, currentYear]);

  return slideX;
}
