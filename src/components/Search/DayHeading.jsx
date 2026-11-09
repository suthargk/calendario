// A day section's header in the event lists: "TODAY" on the left, "Thu, 22
// Oct" on the right (see getDayHeading in dayGroups.js).
const DayHeading = ({ group, t }) => (
  <div className="flex items-baseline justify-between gap-2 px-2.5">
    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
      {group.labelKey ? t(group.labelKey) : group.label}
    </h3>
    <span className="shrink-0 text-xs text-gray-400 dark:text-slate-400">
      {group.date}
    </span>
  </div>
);

export default DayHeading;
