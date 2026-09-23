import dayjs from "dayjs";

const DEFAULT_START_HOUR = 9;
const LAST_START_HOUR = 23;

// The default range for a new event on the selected day: today starts at the
// next full hour (a 9am default would already be in the past); any other day
// starts at 9am; both run one hour. Both providers' in-app editors seed their
// form from this.
export const getDefaultEventRange = ({ year, month, date }) => {
  const day = dayjs(new Date(year, month, date));
  const startHour = day.isSame(dayjs(), "day")
    ? Math.min(dayjs().hour() + 1, LAST_START_HOUR)
    : DEFAULT_START_HOUR;
  const start = day.hour(startHour);

  return { start, end: start.add(1, "hour") };
};
