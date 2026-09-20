import dayjs from "dayjs";

const OUTLOOK_CREATE_EVENT_URL =
  "https://outlook.office.com/calendar/0/deeplink/compose";

const DEFAULT_START_HOUR = 9;
const LAST_START_HOUR = 23;

// The default range for a new event on the selected day: today starts at the
// next full hour (a 9am default would already be in the past); any other day
// starts at 9am; both run one hour. Google's in-app editor seeds its form
// from this, and the Outlook deep link below — Outlook has no in-extension
// editor yet, so "create" opens its own new-event page — carries the same
// range with no timezone, so Outlook reads it in the user's own calendar
// timezone.
export const getDefaultEventRange = ({ year, month, date }) => {
  const day = dayjs(new Date(year, month, date));
  const startHour = day.isSame(dayjs(), "day")
    ? Math.min(dayjs().hour() + 1, LAST_START_HOUR)
    : DEFAULT_START_HOUR;
  const start = day.hour(startHour);

  return { start, end: start.add(1, "hour") };
};

export const getOutlookCreateEventUrl = (selectedDate) => {
  const { start, end } = getDefaultEventRange(selectedDate);
  const format = "YYYY-MM-DD[T]HH:mm:ss";
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    startdt: start.format(format),
    enddt: end.format(format),
  });

  return `${OUTLOOK_CREATE_EVENT_URL}?${params}`;
};
