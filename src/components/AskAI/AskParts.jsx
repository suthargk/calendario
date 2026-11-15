import AlertCircleIcon from "../../assets/icons/AlertCircleIcon";
import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import ShieldIcon from "../../assets/icons/ShieldIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import { useTranslation } from "../../i18n";
import useAccentClasses from "../common/useAccentClasses";
import { fill } from "../CreateEvent/repeatLabels";
import { eventSpan } from "./logic/askResolve";

// Small pieces the Ask cards share, drawn like the create sheet and the
// search page (same grays/slates, accent through useAccentClasses).

export const NOTE_TONES = {
  info: "bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-200",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200",
  bad: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200",
  ok: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200",
  plain: "bg-gray-50 text-gray-600 ring-1 ring-gray-100 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-slate-700/60",
};

const NOTE_ICONS = { info: AlertCircleIcon, warn: AlertCircleIcon, bad: AlertCircleIcon, ok: CheckedRoundedIcon, plain: ShieldIcon };

export const Note = ({ tone = "info", children, action }) => {
  const Icon = NOTE_ICONS[tone];
  return (
    <div className={`flex items-start gap-2 rounded-xl px-2.5 py-2 text-[12px] leading-snug ${NOTE_TONES[tone]}`}>
      <Icon width={14} height={14} className="mt-px shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
};

// A note from the resolver: { tone, key, values }.
export const KeyedNote = ({ note }) => {
  const { t } = useTranslation();
  return <Note tone={note.tone}>{fill(t(note.key), note.values || {})}</Note>;
};

const CARD_TONES = {
  default: "border-gray-200 bg-white dark:border-slate-700/60 dark:bg-slate-800/60",
  danger: "border-red-200 bg-white dark:border-red-500/30 dark:bg-slate-800/60",
  accent: "border-blue-200 bg-blue-50/60 dark:border-blue-500/30 dark:bg-blue-500/10",
};

export const Card = ({ children, className = "", tone = "default" }) => (
  <div className={`flex flex-col gap-2.5 rounded-2xl border p-3 ${CARD_TONES[tone]} ${className}`}>
    {children}
  </div>
);

export const Label = ({ children }) => (
  <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">{children}</span>
);

export const Chip = ({ children, onClick, selected = false, disabled = false }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] leading-none transition disabled:opacity-40 ${
        selected
          ? `${accent.border} ${accent.tint} ${accent.text} font-semibold`
          : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      } ${accent.focus}`}
    >
      {children}
    </button>
  );
};

export const useEventTimeText = () => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const time = (day) =>
    new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", hour12: timeFormat !== "24" }).format(day.toDate());
  const date = (day, { weekday = true } = {}) =>
    new Intl.DateTimeFormat(language, { ...(weekday && { weekday: "short" }), month: "short", day: "numeric" }).format(
      day.toDate(),
    );
  const range = (start, end, allDay) => {
    if (allDay) {
      const last = end.subtract(1, "day");
      return last.isAfter(start, "day") ? `${date(start)} – ${date(last)} · ${t("allDay")}` : `${date(start)} · ${t("allDay")}`;
    }
    return start.isSame(end, "day")
      ? `${date(start)} · ${time(start)} – ${time(end)}`
      : `${date(start)} ${time(start)} – ${date(end)} ${time(end)}`;
  };
  // Old → new times on one day only need the times.
  const shortRange = (start, end, allDay, other) =>
    !allDay && other && start.isSame(other, "day") && start.isSame(end, "day") ? `${time(start)} – ${time(end)}` : range(start, end, allDay);
  return { time, date, range, shortRange };
};

// One event the way the search page lists it: time column, color bar,
// title, a meta line.
export const EventLine = ({ event, meta, right, struck = false, muted = false }) => {
  const { time, date } = useEventTimeText();
  const { t } = useTranslation();
  const { start, end, allDay } = eventSpan(event);
  return (
    <div className={`grid grid-cols-[66px_3px_minmax(0,1fr)_auto] items-center gap-2.5 ${muted ? "opacity-50" : ""}`}>
      <div className="flex flex-col whitespace-nowrap tabular-nums">
        <span className="text-[12.5px] font-semibold text-gray-900 dark:text-slate-50">
          {allDay ? t("allDay") : time(start)}
        </span>
        <span className="text-[11.5px] text-gray-500 dark:text-slate-400">{date(start, { weekday: false })}</span>
      </div>
      <span
        className="min-h-[30px] self-stretch rounded-sm"
        style={{ backgroundColor: event.calendarColor || event.backgroundColor || "#3b82f6" }}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className={`truncate text-[13.5px] font-semibold text-gray-900 dark:text-slate-50 ${struck ? "line-through opacity-60" : ""}`}>
          {event.summary || t("noTitle")}
        </p>
        <p className="truncate text-[11.5px] text-gray-500 dark:text-slate-400">
          {meta ?? (allDay ? "" : `${time(start)} – ${time(end)}`)}
        </p>
      </div>
      {right || <span />}
    </div>
  );
};

// "old → new" for one field.
export const Change = ({ from, to }) => (
  <span className="text-[12.5px] text-gray-700 dark:text-slate-200">
    {from && <span className="text-gray-400 line-through dark:text-slate-500">{from}</span>}
    {from && <span className="mx-1 text-gray-400 dark:text-slate-500">→</span>}
    <span className="rounded bg-blue-50 px-1 font-semibold text-gray-900 dark:bg-blue-500/10 dark:text-slate-50">{to}</span>
  </span>
);

export const Radio = ({ selected, title, subtitle, onSelect, right }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`grid w-full grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-2.5 px-3 py-2.5 text-left transition ${
        selected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800"
      } ${accent.focus}`}
    >
      <span
        className={`mt-0.5 h-4 w-4 rounded-full border-[1.5px] ${
          selected ? `border-[5px] bg-white ${accent.borderStrong}` : "border-gray-300 dark:border-slate-500"
        }`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-gray-900 dark:text-slate-50">{title}</span>
        {subtitle && <span className="block text-[12px] leading-snug text-gray-500 dark:text-slate-400">{subtitle}</span>}
      </span>
      {right || <span />}
    </button>
  );
};

export const RadioGroup = ({ children }) => (
  <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-slate-700/60 dark:border-slate-700/60 dark:bg-slate-800/60">
    {children}
  </div>
);

export const countText = (t, singularKey, pluralKey, n) => fill(t(n === 1 ? singularKey : pluralKey), { n });
