import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import SparkleIcon from "../../../assets/icons/SparkleIcon";
import { useCreateEvent } from "../CreateEventContext";
import { formatMinutesAsTime } from "../formatters";
import { fill } from "../repeatLabels";
import { LinkButton } from "./ui";

const MAX_LISTED = 2;

// A heads-up (not a blocker) that the chosen time overlaps events already on
// the calendar: what they are and when, with the way out — Find a time —
// right inside the card.
const ConflictNotice = ({ conflicts, onFindTime }) => {
  const { t, language, timeFormat } = useCreateEvent();
  const listed = conflicts.slice(0, MAX_LISTED);
  const hidden = conflicts.length - listed.length;
  const formatMinute = (minute) =>
    formatMinutesAsTime(Math.round(minute), language, timeFormat);

  return (
    <div
      role="status"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 dark:border-red-500/30 dark:bg-red-500/10"
    >
      <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
        <AlertCircleIcon width={16} height={16} className="shrink-0" />
        <p className="text-[12px] font-semibold">
          {t(conflicts.length === 1 ? "conflictOne" : "conflictMany")}
        </p>
      </div>

      <ul className="mt-1.5 space-y-1 pl-6">
        {listed.map((item) => (
          <li key={item.id} className="min-w-0 text-[12px] leading-snug">
            <span className="block truncate font-medium text-gray-900 dark:text-slate-50">
              {item.title || t("busy")}
            </span>
            <span className="block text-[11px] tabular-nums text-gray-600 dark:text-slate-400">
              {formatMinute(item.startMin)} – {formatMinute(item.endMin)}
            </span>
          </li>
        ))}
        {hidden > 0 && (
          <li className="text-[11px] text-gray-600 dark:text-slate-400">
            {fill(t("conflictMore"), { n: hidden })}
          </li>
        )}
      </ul>

      {onFindTime && (
        <div className="mt-2 border-t border-red-200 pt-2 dark:border-red-500/20">
          <LinkButton icon={<SparkleIcon width={14} height={14} />} onClick={onFindTime}>
            {t("findATime")}
          </LinkButton>
        </div>
      )}
    </div>
  );
};

export default ConflictNotice;
