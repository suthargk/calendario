import { AnimatePresence, motion, useReducedMotion, useTransform } from "framer-motion";

import { bgColor } from "../../../color";
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  DOT_ROW_GAP_PX,
  DOT_ROW_PX,
  HEIGHT_TRANSITION,
  STRIP_RADIUS,
} from "./stripConstants";

// Rendered twice per date — once in the sliding base row, once in the
// white-text copy clipped inside the selection pill — so both copies must
// derive identical scale/opacity from slideX or the pill mask misaligns.
// Cells shrink and dim with their live distance from the strip's center,
// giving the row its chained, receding look while it slides.
// `dots` is undefined when the row isn't shown (plain list view), an empty
// array for a day with no events, otherwise one event color per dot. Dots
// pop in when a day's events arrive (and shrink away when they go), rather
// than blinking on once loading finishes; ones already there when the cell
// mounts (sliding the strip) just show. `showDots`: whether the strip makes
// room for the dot row at all (see MinimalisticCalendarBody) — the row and
// the cell grow and shrink together as it comes and goes.
const DayCell = ({
  dateObj,
  index,
  slideX,
  isPillCopy,
  language,
  onSelect,
  cellHeight = CELL_HEIGHT,
  showDots,
  dots,
}) => {
  const cellDistance = (x) =>
    Math.abs((index - STRIP_RADIUS) * CELL_WIDTH + x) / CELL_WIDTH;
  const scale = useTransform(slideX, (x) =>
    Math.max(0.8, 1 - 0.06 * cellDistance(x))
  );
  const opacity = useTransform(slideX, (x) =>
    Math.max(0.55, 1 - 0.1 * cellDistance(x))
  );
  // A dot grows its own width and spacing too, so the centered row widens
  // smoothly instead of the dots beside it jumping over.
  const shouldReduceMotion = useReducedMotion();
  const dotHidden = shouldReduceMotion
    ? { opacity: 0 }
    : { opacity: 0, scale: 0, width: 0, marginLeft: 0 };
  const dotShown = (i) => ({ opacity: 1, scale: 1, width: 6, marginLeft: i ? 4 : 0 });
  const heightTransition = shouldReduceMotion ? { duration: 0 } : HEIGHT_TRANSITION;

  return (
    <motion.div
      initial={false}
      animate={{ height: cellHeight }}
      transition={heightTransition}
      style={{
        minWidth: `${CELL_WIDTH}px`,
        scale,
        opacity,
      }}
      className={`py-2.5 flex flex-col items-center cursor-pointer text-center text-sm ${
        isPillCopy ? "text-white" : ""
      }`}
      onClick={onSelect}
    >
      <div
        className={`${
          isPillCopy ? "text-white" : "text-gray-400 dark:text-slate-400"
        } leading-none`}
      >
        {new Intl.DateTimeFormat(language, {
          weekday: "short",
        }).format(new Date(2023, 0, dateObj.day + 1))}
      </div>
      <div className="mt-2 text-lg leading-none">
        {String(dateObj.date).padStart(2, "0")}
      </div>
      {dots && (
        <motion.div
          initial={false}
          animate={{
            height: showDots ? DOT_ROW_PX : 0,
            marginTop: showDots ? DOT_ROW_GAP_PX : 0,
          }}
          transition={heightTransition}
          className="flex items-center overflow-hidden"
          aria-hidden="true"
        >
          <AnimatePresence initial={false}>
            {dots.map((color, i) => (
              <motion.span
                key={i}
                initial={dotHidden}
                animate={dotShown(i)}
                exit={dotHidden}
                transition={{ type: "spring", stiffness: 500, damping: 26, delay: i * 0.05 }}
                // On the selection pill (accent-colored) the dots go white, or an
                // event in the accent color would vanish into it.
                style={{ width: 6, marginLeft: i ? 4 : 0 }}
                className={`h-1.5 shrink-0 rounded-full transition-colors duration-300 ${
                  isPillCopy
                    ? "bg-white"
                    : `${bgColor[color]?.light ?? "bg-gray-400"} ${bgColor[color]?.darkMode ?? ""}`
                }`}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </motion.div>
  );
};

export default DayCell;
