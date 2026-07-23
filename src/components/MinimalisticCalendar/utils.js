export const getPrevNextFiveDates = ({
  currentDate,
  currentDay,
  daysInPreviousMonth,
  daysInMonth,
  radius = 3,
}) => {
  return new Array(radius * 2 + 1).fill(null).map((_, index) => {
    const offset = index - radius;
    const day = (((currentDay + offset) % 7) + 7) % 7;
    let date = currentDate + offset;

    if (date < 1) {
      return {
        date: daysInPreviousMonth + date,
        day,
        isCurrentMonthDate: false,
        isPrevMonthDate: true,
        isNextMonthDate: false,
      };
    }

    if (date > daysInMonth) {
      return {
        date: date - daysInMonth,
        day,
        isCurrentMonthDate: false,
        isPrevMonthDate: false,
        isNextMonthDate: true,
      };
    }

    return {
      date,
      day,
      isCurrentMonthDate: true,
      isPrevMonthDate: false,
      isNextMonthDate: false,
    };
  });
};
