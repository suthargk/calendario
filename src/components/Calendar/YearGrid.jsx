import { useContext, useMemo } from "react";

import dayjs from "dayjs";

import { AccentColorContext } from "../../App";
import { bgColor, outlineColor, ringColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";

// A 3x4 grid of month names for viewYear, purely local like MonthGrid —
// picking a month here only changes what MonthGrid displays next, it never
// touches Redux itself.
const YearGrid = ({ viewYear, selectedDate, onSelectMonth }) => {
  const { language } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const today = dayjs();

  const monthNames = useMemo(() => {
    return Array.from({ length: 12 }, (_, index) =>
      new Intl.DateTimeFormat(language, { month: "short" }).format(
        new Date(2023, index, 1)
      )
    );
  }, [language]);

  return (
    <div className="grid grid-cols-3 gap-1.5 p-0.5 w-full">
      {monthNames.map((name, index) => {
        const isToday = today.year() === viewYear && today.month() === index;
        const isSelected =
          selectedDate.year === viewYear && selectedDate.month === index;

        return (
          <button
            key={index}
            onClick={() => onSelectMonth(index)}
            className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
              isSelected
                ? `${bgColor[accentColor].light} text-white hover:brightness-110`
                : isToday
                ? `${textColor[accentColor].dark} ring-1 ${ringColor[accentColor].dark} ${ringColor[accentColor].darkMode.dark} hover:bg-gray-100 dark:hover:bg-slate-700`
                : "hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-800 dark:text-slate-200"
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
};

export default YearGrid;
