import { motion, useTransform } from "framer-motion";

import { bgColor } from "../../../color";
import { CELL_HEIGHT, CELL_WIDTH, STRIP_RADIUS } from "./stripConstants";

// Rendered twice per date — once in the sliding base row, once in the
// white-text copy clipped inside the selection pill — so both copies must
// derive identical scale/opacity from slideX or the pill mask misaligns.
// Cells shrink and dim with their live distance from the strip's center,
// giving the row its chained, receding look while it slides.
// `dots` is undefined when the row isn't shown (plain list view), an empty
// array for a day with no events, otherwise one event color per dot.
const DayCell = ({
  dateObj,
  index,
  slideX,
  isPillCopy,
  language,
  onSelect,
  cellHeight = CELL_HEIGHT,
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

  return (
    <motion.div
      style={{
        minWidth: `${CELL_WIDTH}px`,
        height: `${cellHeight}px`,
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
      {dots && (
        <div className="flex h-1.5 items-center gap-1" aria-hidden="true">
          {dots.map((color, i) => (
            <span
              key={i}
              // On the selection pill (accent-colored) the dots go white, or an
              // event in the accent color would vanish into it.
              className={`h-1.5 w-1.5 rounded-full ${
                isPillCopy
                  ? "bg-white"
                  : `${bgColor[color]?.light ?? "bg-gray-400"} ${bgColor[color]?.darkMode ?? ""}`
              }`}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default DayCell;
