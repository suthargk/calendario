import { motion } from "framer-motion";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import BackButton from "../common/BackButton";
import SectionTitle from "./SectionTitle";

// One recurring series' occurrences, grouped by month, drilled into from a
// series entry in the top-level results.
const SeriesResultsView = ({
  openSeries,
  setOpenSeries,
  inputRef,
  groupedSeriesOccurrences,
  renderEventRow,
  handleShowMoreMonths,
  isLoadingMore,
  showNoMoreMonthsMessage,
  focusRingClass,
  t,
}) => (
  <motion.div
    key="series"
    initial={{ opacity: 0, x: 8 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: 8 }}
    transition={{ duration: 0.15 }}
    className="space-y-3"
  >
    {/* Sticky for the same reason as the top-level back button: an
        expanded occurrence's detail card can push this well past one
        screen. will-change-transform promotes this to its own GPU
        compositing layer — without it, a scrolled-under row can paint
        above this sticky element despite the lower z-index, a known
        browser compositing-order quirk when a sticky element has no
        transform/opacity of its own to be promoted by. */}
    <div className="sticky top-0 z-20 flex items-center gap-2 bg-white dark:bg-slate-900 will-change-transform">
      <BackButton
        accent
        onClick={() => {
          setOpenSeries(null);
          inputRef.current?.focus();
        }}
      />
      <span
        title={openSeries.summary}
        className="text-sm text-gray-700 dark:text-slate-50 whitespace-nowrap overflow-hidden text-ellipsis"
      >
        {openSeries.summary || t("noTitle")}
      </span>
    </div>

    {groupedSeriesOccurrences.map((group) => (
      <div key={group.key} className="space-y-1">
        <SectionTitle accent>{group.label}</SectionTitle>
        <div className="space-y-0.5">
          {group.items.map(({ event, index }) => renderEventRow(event, index))}
        </div>
      </div>
    ))}

    {/* No occurrence has turned up in any window loaded so far (e.g. an
        annual event whose next date is further out than the initial 6
        months) — nudge toward the button below instead of leaving the list
        looking just blank. */}
    {groupedSeriesOccurrences.length === 0 && !isLoadingMore && (
      <p className="text-center text-xs text-gray-400 dark:text-slate-400">
        {t("noOccurrencesInRange")}
      </p>
    )}

    <button
      onClick={handleShowMoreMonths}
      disabled={isLoadingMore}
      className={`w-full flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200 disabled:opacity-60 ${focusRingClass}`}
    >
      {isLoadingMore && <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />}
      {isLoadingMore ? t("loadingMore") : t("showNextMonths")}
    </button>
    {groupedSeriesOccurrences.length > 0 && showNoMoreMonthsMessage && (
      <p className="text-center text-xs text-gray-400 dark:text-slate-400">
        {t("noMoreEventsFound")}
      </p>
    )}
  </motion.div>
);

export default SeriesResultsView;
