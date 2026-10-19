import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import CloseIcon from "../../../assets/icons/CloseIcon";
import QuestionMark from "../../../assets/icons/QuestionMark";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useTranslation } from "../../../i18n";
import useAccentClasses from "../useAccentClasses";
import { Pill } from "./detailUi";

// Cancelled is shown by the timing pill instead, not doubled up here.
const STATUS_STYLES = {
  confirmed: {
    className: "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400",
    Icon: CheckedRoundedIcon,
    labelKey: "confirmed",
  },
  tentative: {
    className: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    Icon: QuestionMark,
    labelKey: "tentative",
  },
};

const TimingPill = ({ timing }) => {
  const accent = useAccentClasses();

  switch (timing.state) {
    case "live":
      return (
        <Pill className="bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-flash" />
          {timing.label}
          <span className="font-normal opacity-80">· {timing.detail}</span>
        </Pill>
      );
    case "upcoming":
      return (
        <Pill className={`${accent.soft} ${accent.text}`}>
          <TimeClockOutlinedIcon width={11} height={11} />
          {timing.label}
        </Pill>
      );
    case "ended":
      return (
        <Pill className="bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300">
          {timing.label}
        </Pill>
      );
    case "cancelled":
      return (
        <Pill className="bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400">
          <CloseIcon width={10} height={10} />
          {timing.label}
        </Pill>
      );
    default:
      return null;
  }
};

const EventDetailOverlayTitle = ({ summary, meetingStatus, timing }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const status = STATUS_STYLES[meetingStatus];
  const isCancelled = timing.state === "cancelled";

  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.soft} ${accent.text}`}
      >
        <CalendarIcon width={20} height={20} />
      </span>

      <div className="min-w-0 flex-1">
        <h1
          className={`text-[16px] font-semibold leading-snug text-gray-900 [overflow-wrap:anywhere] dark:text-slate-50 ${
            isCancelled ? "line-through decoration-gray-400 dark:decoration-slate-500" : ""
          }`}
        >
          {summary || t("noTitle")}
        </h1>

        {(status || timing.state) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {status && !isCancelled && (
              <Pill className={`capitalize ${status.className}`}>
                <status.Icon width={10} height={10} />
                {t(status.labelKey)}
              </Pill>
            )}
            <TimingPill timing={timing} />
          </div>
        )}
      </div>
    </div>
  );
};

export default EventDetailOverlayTitle;
