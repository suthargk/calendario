import { AnimatePresence, motion } from "framer-motion";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import FilterIcon from "../../assets/icons/FilterIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import { bgColor, borderColor, subtleBgColor, textColor } from "../../color";

// Pinned to the search box's own top-right corner (not vertically centered
// over its full height) so it stays put in the same spot regardless of how
// many chip rows are wrapped below it — the alternative (a plain trailing
// flex item) would let it drift down to whatever row the input currently
// sits on, which is exactly the kind of "the close button moved" jump a
// user reaching for it wouldn't expect.
const SearchInputActionButtons = ({
  isRemoteLoading,
  query,
  pushUndoSnapshot,
  setQuery,
  inputRef,
  t,
  focusRingClass,
  filterButtonRef,
  isFilterPanelOpen,
  setIsFilterPanelOpen,
  activeFilterCount,
  accentColor,
  onClose,
}) => (
  <div className="absolute right-1.5 top-[5px] flex items-center gap-1">
    {isRemoteLoading ? (
      <SpinnerIcon className="w-4 h-4 animate-spin text-gray-400 dark:text-slate-400" />
    ) : query ? (
      <button
        type="button"
        onClick={() => {
          pushUndoSnapshot(query);
          setQuery("");
          inputRef.current?.focus();
        }}
        aria-label={t("clearSearch")}
        className={`p-1 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded-full ${focusRingClass}`}
      >
        <CloseSolidIcon className="w-4 h-4" />
      </button>
    ) : null}
    <button
      ref={filterButtonRef}
      onClick={() => setIsFilterPanelOpen((prev) => !prev)}
      aria-label={t("filters")}
      aria-expanded={isFilterPanelOpen}
      className={`relative p-1 border rounded-lg duration-300 ${focusRingClass} ${
        isFilterPanelOpen || activeFilterCount > 0
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
          : "text-gray-400 dark:text-slate-400 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
      }`}
    >
      <FilterIcon className="w-3.5 h-3.5" />
      {activeFilterCount > 0 && (
        <span
          className={`absolute -top-1 -right-1 min-w-[13px] h-[13px] px-[3px] flex items-center justify-center rounded-full text-[9px] font-semibold text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode}`}
        >
          {activeFilterCount}
        </span>
      )}
    </button>
    {/* Hidden while the filter panel is open — it sits directly above the
        panel's own Done/Reset footer, and having two different "leave"
        affordances stacked right on top of each other there read as visual
        clutter more than a real choice. Escape and clicking outside the
        panel still close it. Collapses its own width (rather than framer's
        `layout` prop on the filter button, tried first) — `layout` FLIP-
        animates via a transform, and it measured this button as already at
        its final position within one frame, then spent the next ~450ms
        spring-correcting a separate ~4px wobble on top of that, which read
        as a snap-then-jitter rather than one clean move. Animating this
        element's own width to/from 0 (the same overflow-hidden +
        AnimatePresence pattern already used for the chip-summary card in
        FilterPanel.jsx and the undo toast) drives a real synchronous layout
        change every frame instead, so the filter button just reflows next
        to it for free — no projection math involved. */}
    <AnimatePresence initial={false}>
      {!isFilterPanelOpen && (
        <motion.div
          key="close-search"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: "auto", opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          <button
            onClick={onClose}
            aria-label={t("close")}
            className={`p-1 border border-gray-200 dark:border-slate-700 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 duration-300 rounded-lg ${focusRingClass}`}
          >
            <CloseSolidIcon className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

export default SearchInputActionButtons;
