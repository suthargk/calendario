import { motion, useTransform } from "framer-motion";

import { CELL_HEIGHT, CELL_WIDTH, STRIP_RADIUS } from "./stripConstants";

// Rendered twice per date — once in the sliding base row, once in the
// white-text copy clipped inside the selection pill — so both copies must
// derive identical scale/opacity from slideX or the pill mask misaligns.
// Cells shrink and dim with their live distance from the strip's center,
// giving the row its chained, receding look while it slides.
const DayCell = ({ dateObj, index, slideX, isPillCopy, language, onSelect }) => {
  const cellDistance = (x) =>
    Math.abs((index - STRIP_RADIUS) * CELL_WIDTH + x) / CELL_WIDTH;
  const scale = useTransform(slideX, (x) =>
    Math.max(0.8, 1 - 0.06 * cellDistance(x))
  );
  const opacity = useTransform(slideX, (x) =>
    Math.max(0.55, 1 - 0.1 * cellDistance(x))
  );

  return (
    <motion.div
      style={{
        minWidth: `${CELL_WIDTH}px`,
        height: `${CELL_HEIGHT}px`,
        scale,
        opacity,
      }}
      className={`py-2.5 flex flex-col justify-between items-center cursor-pointer text-center text-sm ${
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
      <div className="text-lg leading-none">
        {String(dateObj.date).padStart(2, "0")}
      </div>
    </motion.div>
  );
};

export default DayCell;
