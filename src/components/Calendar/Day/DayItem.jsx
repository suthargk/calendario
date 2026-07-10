import { useContext } from "react";

import dayjs from "dayjs";

import { AccentColorContext } from "../../../App";
import { bgColor } from "../../../color";

const DayItem = ({
  rowDate,
  currentMonth,
  currentYear,
  select,
  handleDaySelect,
  day,
}) => {
  const todayFullDateFormat = dayjs().format("YYYY-MM-DD");
  const { accentColor } = useContext(AccentColorContext);
  const selectFullDateFormat = dayjs(
    new Date(select.year, select.month, select.date)
  ).format("YYYY-MM-DD");

  const rowFullDateFormat = dayjs(
    new Date(currentYear, currentMonth, rowDate.date)
  ).format("YYYY-MM-DD");

  return (
    <td
      className={` text-center p-2 rounded cursor-pointer ${
        rowDate.isCurrentMonthDate && selectFullDateFormat === rowFullDateFormat
          ? selectFullDateFormat === todayFullDateFormat
            ? `${bgColor[accentColor].light} text-white`
            : "bg-gray-100 dark:bg-slate-700"
          : ""
      } 
      ${
        rowDate.isPrevMonthDate || rowDate.isNextMonthDate ? "opacity-20" : ""
      }`}
      onClick={() => handleDaySelect(rowDate, day)}
    >
      {rowDate.date}
    </td>
  );
};

export default DayItem;
