import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useTranslation } from "../../../i18n";
import { formatTimeZone } from "../../CreateEvent/formatters";
import { formatDurationShort, getSystemTimeZone } from "../../../utils/timeFormat";
import { DetailGroup, DetailRow } from "./detailUi";

const ICON = { width: 15, height: 15 };

const formatDay = (date) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);

// An all-day event's dates are plain "YYYY-MM-DD" days with no instant
// behind them — read as local midnight, not UTC.
const parseDay = (value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

// Google's all-day `end.date` is exclusive (a one-day event ends the next
// day), so the last day shown is the one before it.
const getAllDaySubtitle = (start, end) => {
  const first = parseDay(start.date);
  const last = end?.date ? parseDay(end.date) : first;
  if (end?.date) last.setDate(last.getDate() - 1);
  return last > first ? `${formatDay(first)} – ${formatDay(last)}` : formatDay(first);
};

// Times are displayed in the viewer's own zone (see the "allTimesLocal"
// note in the footer), so this names that zone, not the event's.
const EventWhen = ({ start, end, startTimeFormat, endTimeFormat, isRecurring }) => {
  const { t, language } = useTranslation();
  const isAllDay = !start?.dateTime && Boolean(start?.date);
  const timeZone = getSystemTimeZone();

  let title;
  let subtitle;
  if (isAllDay) {
    title = t("allDay");
    subtitle = getAllDaySubtitle(start, end);
  } else {
    const startsAt = new Date(start.dateTime);
    const minutes = Math.round((new Date(end.dateTime) - startsAt) / 60000);
    const isCrossDay = startTimeFormat.shortDate !== endTimeFormat.shortDate;
    title = isCrossDay
      ? `${startTimeFormat.shortDate}, ${startTimeFormat.time} – ${endTimeFormat.shortDate}, ${endTimeFormat.time}`
      : `${startTimeFormat.time} – ${endTimeFormat.time}`;
    subtitle = isCrossDay
      ? formatDurationShort(minutes)
      : `${formatDay(startsAt)} · ${formatDurationShort(minutes)}`;
  }

  return (
    <DetailGroup>
      <DetailRow
        icon={<TimeClockOutlinedIcon {...ICON} />}
        title={<span className="tabular-nums">{title}</span>}
        subtitle={subtitle}
        wrapTitle
      />
      {!isAllDay && (
        <DetailRow
          icon={<GlobeOutlineIcon {...ICON} />}
          title={formatTimeZone(timeZone, language)}
          subtitle={timeZone}
        />
      )}
      {isRecurring && (
        <DetailRow icon={<RepeatIcon {...ICON} />} title={t("repeatPartOfSeries")} />
      )}
    </DetailGroup>
  );
};

export default EventWhen;
