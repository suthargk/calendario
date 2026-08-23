import { AnimatePresence, motion } from "framer-motion";

import RefreshIcon from "../../assets/icons/RefreshIcon";
import SparkleIcon from "../../assets/icons/SparkleIcon";

// Offered after any removal — a single chip's ×, Backspace-removes-last-
// chip, a filter toggled off in the panel, Escape's/Back's own clear-to-
// browse-page shortcut, the × button — since there's otherwise no way back
// for a filter that took real effort to build (see useUndoHistory for what
// counts as a removal, and why it's a stack rather than a single slot).
// Self-dismisses after a few seconds, or immediately once there's new
// content to protect instead. Animated in/out (height + opacity) rather
// than plain conditional rendering — both its appearance and its
// disappearance used to be an instant pop/vanish that read as a layout
// glitch. overflow-hidden on the outer motion.div is what makes the "auto"
// height animatable at all; mt-2 stays on the inner div so it collapses
// away as part of the height:0 exit instead of leaving a gap.
const UndoToast = ({
  undoStack,
  lastUndoReason,
  trimmedQuery,
  handleUndoClear,
  focusRingClass,
  t,
}) => (
  <AnimatePresence>
    {undoStack.length > 0 && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="overflow-hidden"
      >
        <div className="flex items-center gap-2 mt-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-gray-600 dark:text-slate-300">
          {lastUndoReason === "nlConvert" ? (
            <SparkleIcon
              width={13}
              height={13}
              className="shrink-0 text-gray-400 dark:text-slate-500"
            />
          ) : (
            <RefreshIcon
              width={13}
              height={13}
              className="shrink-0 text-gray-400 dark:text-slate-500"
            />
          )}
          <span className="min-w-0 flex-1 truncate">
            {lastUndoReason === "nlConvert"
              ? t("nlAutoConvertedLabel")
              : trimmedQuery
                ? t("filterRemovedLabel")
                : t("queryClearedLabel")}
          </span>
          <button
            type="button"
            onClick={handleUndoClear}
            className={`shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 rounded ${focusRingClass}`}
          >
            {t("undoLabel")}
          </button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

export default UndoToast;
