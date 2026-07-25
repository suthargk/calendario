import { useMemo } from "react";

import { useTranslation } from "../../i18n";

const CalendarWeekdays = () => {
  const { language } = useTranslation();
  const weekdays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2023, 0, index + 1);

      return new Intl.DateTimeFormat(language, {
        weekday: "narrow",
      }).format(date);
    });
  }, [language]);

  return (
    <tr>
      {weekdays.map((weekday, index) => {
        return (
          <th
            key={index}
            className="p-0.5 text-center text-[11px] font-normal text-gray-500 dark:text-slate-400"
          >
            {weekday}
          </th>
        );
      })}
    </tr>
  );
};

export default CalendarWeekdays;
