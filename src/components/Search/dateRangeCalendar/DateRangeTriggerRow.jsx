import CalendarIcon from "../../../assets/icons/CalendarIcon";
import { borderColor, subtleBgColor } from "../../../color";

const formatTriggerDate = (day, language) =>
  new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(day.toDate());

const DateRangeTriggerRow = ({
  rowRef,
  fromDay,
  toDay,
  activeField,
  openField,
  language,
  t,
  accentColor,
  focusRingClass,
}) => {
  const triggerClasses = (isOpen) =>
    `flex-1 min-w-0 flex items-center gap-1.5 text-xs px-2 py-1.5 border rounded-lg dark:bg-slate-800 ${focusRingClass} ${
      isOpen
        ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
        : "border-gray-200 dark:border-slate-700"
    }`;

  const renderTrigger = (field, day, label) => (
    <button
      type="button"
      onClick={() => openField(field)}
      aria-label={label}
      aria-expanded={activeField === field}
      className={triggerClasses(activeField === field)}
    >
      <CalendarIcon
        width={12}
        height={12}
        className="shrink-0 text-gray-400 dark:text-slate-500"
      />
      <span
        className={`truncate ${
          day
            ? "text-gray-700 dark:text-slate-200"
            : "text-gray-400 dark:text-slate-500"
        }`}
      >
        {day ? formatTriggerDate(day, language) : label}
      </span>
    </button>
  );

  return (
    <div className="flex items-center gap-1.5" ref={rowRef}>
      {renderTrigger("from", fromDay, t("fromDate"))}
      <span className="text-xs text-gray-400 dark:text-slate-500">–</span>
      {renderTrigger("to", toDay, t("toDate"))}
    </div>
  );
};

export default DateRangeTriggerRow;
