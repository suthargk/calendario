import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";

// A completed field:value token whose value isn't in that field's fixed
// vocabulary — buildChipPredicate silently treats it as "match everything"
// for that field, so without this a typo like time:mornign would just fail
// open with no feedback that the filter never actually applied.
const ChipTypoBanner = ({
  visibleChipTypo,
  applyChipTypoFix,
  onDismiss,
  focusRingClass,
  t,
}) => {
  if (!visibleChipTypo) return null;

  return (
    <div className="flex items-center gap-2 mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-2.5 py-1.5 text-xs text-amber-700 dark:text-amber-300">
      <AlertCircleIcon width={13} height={13} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {t("unknownValueLabel")}{" "}
        <span className="font-semibold">
          {visibleChipTypo.field}:{visibleChipTypo.value}
        </span>
      </span>
      <button
        type="button"
        onClick={() => applyChipTypoFix(visibleChipTypo)}
        className={`shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 rounded ${focusRingClass}`}
      >
        {t("didYouMeanLabel")} {visibleChipTypo.suggestion}?
      </button>
      <button
        type="button"
        onClick={() => onDismiss(visibleChipTypo.raw)}
        aria-label={t("dismissLabel")}
        className={`shrink-0 p-0.5 text-amber-500 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 rounded-full ${focusRingClass}`}
      >
        <CloseSolidIcon className="w-3 h-3" />
      </button>
    </div>
  );
};

export default ChipTypoBanner;
