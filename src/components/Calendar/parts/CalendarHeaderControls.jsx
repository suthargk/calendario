import NextChevron from "../../../assets/icons/NextChevron";
import PrevChevron from "../../../assets/icons/PrevChevron";
import { outlineColor, textColor } from "../../../color";

const CalendarHeaderControls = ({
  title,
  mode,
  setMode,
  isTodaySelected,
  handleToday,
  handlePrevMonth,
  handleNextMonth,
  setViewYear,
  accentColor,
  t,
}) => {
  return (
    <div className="flex justify-between items-center px-1 py-0.5">
      <button
        onClick={() => setMode((m) => (m === "month" ? "year" : "month"))}
        aria-label={mode === "month" ? t("selectYear") : t("backToMonth")}
        className={`text-sm font-semibold dark:text-slate-50 rounded-md px-1 -ml-1 py-0.5 cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        {title}
      </button>
      <div className="flex gap-2 justify-between items-center">
        <button
          className={`py-1 px-2 text-xs rounded-md ${
            isTodaySelected
              ? `${textColor[accentColor].dark} bg-gray-100 dark:bg-slate-700`
              : ""
          }`}
          onClick={handleToday}
        >
          {t("today")}
        </button>
        <button
          className="p-1"
          onClick={
            mode === "month"
              ? handlePrevMonth
              : () => setViewYear((y) => y - 1)
          }
          aria-label={
            mode === "month" ? t("previousMonth") : t("previousYear")
          }
        >
          <PrevChevron
            width={9}
            height={11}
            className={textColor[accentColor].dark}
          />
        </button>
        <button
          className="p-1"
          onClick={
            mode === "month"
              ? handleNextMonth
              : () => setViewYear((y) => y + 1)
          }
          aria-label={mode === "month" ? t("nextMonth") : t("nextYear")}
        >
          <NextChevron
            width={9}
            height={11}
            className={textColor[accentColor].dark}
          />
        </button>
      </div>
    </div>
  );
};

export default CalendarHeaderControls;
