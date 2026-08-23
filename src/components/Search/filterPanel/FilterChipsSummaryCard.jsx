import { useContext } from "react";

import { AnimatePresence, motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import { textColor } from "../../../color";

// The chips themselves are already visible inline in the search box right
// above this panel — repeating them here too was pure duplication, and each
// pill already carries its own remove button up there. This card is just
// confirming the two are the same query, with the count doubling as an
// implicit "how many" a user would otherwise have to count chips for; the
// heading/Clear all row above it is the one thing from the old chip row
// worth keeping — a quick way to drop every filter at once without
// scrolling down to the footer's Reset button.
//
// Animated in/out (height + opacity) rather than just conditionally
// rendered — chips.length dropping to 0 (Clear all, or the last chip
// removed some other way) used to make this whole section vanish
// instantly, which read as a layout glitch rather than a deliberate state
// change. overflow-hidden on the outer motion.div is what makes an "auto"
// height animatable at all; the padding lives on the inner div instead of
// here so it doesn't fight the height:0 collapse (padding on the animating
// element itself would still show as a gap when the content height hits 0).
const FilterChipsSummaryCard = ({ chipCount, onClearFilters, focusRingClass, t }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <AnimatePresence initial={false}>
      {chipCount > 0 && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="shrink-0 overflow-hidden"
        >
          <div className="px-3 pt-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide">
                {t("filtersAppliedHeading")}
              </p>
              <button
                type="button"
                onClick={onClearFilters}
                className={`text-[11px] font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
              >
                {t("clearAll")}
              </button>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-gray-50 dark:bg-slate-800 p-2.5">
              <CheckedRoundedIcon
                width={16}
                height={16}
                className="shrink-0 mt-0.5 text-emerald-500 dark:text-emerald-400"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-700 dark:text-slate-200">
                  {chipCount} {t("filtersAppliedLabel")}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">
                  {t("filtersReflectedInSearchLabel")}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FilterChipsSummaryCard;
