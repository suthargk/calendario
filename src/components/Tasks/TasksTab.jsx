import { AnimatePresence, motion } from "framer-motion";

import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import FilterIcon from "../../assets/icons/FilterIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import { syncAllTasks } from "../../store/services/tasks";
import CreateEventButton from "../CalendarEvents/CalendarTabSection/CreateEventButton";
import SkeletonEventCard from "../CalendarEvents/CalendarTabSection/SkeletonEventCard";
import Select from "../common/Select";
import useAccentClasses from "../common/useAccentClasses";
import { openCreateTask, openTaskDetail } from "../CreateEvent/createEventEvents";
import { ConnectTasksBanner, ConnectTasksEmptyState } from "./parts/ConnectTasksPrompt";
import TaskRow from "./parts/TaskRow";
import { fillText } from "./taskLabels";
import useTasksTab from "./useTasksTab";

const GROUP_LABEL_KEYS = {
  overdue: "taskGroupOverdue",
  today: "today",
  upcoming: "taskGroupUpcoming",
  noDate: "taskGroupNoDate",
  completed: "taskGroupCompleted",
};

const FILTERS = [
  { value: "all", labelKey: "taskFilterAll", countKey: "all" },
  { value: "google", labelKey: "taskFilterGoogle", countKey: "google" },
  { value: "microsoft", labelKey: "taskFilterOutlook", countKey: "microsoft" },
];

const SORT_OPTIONS = [
  { value: "due", labelKey: "taskSortDue", shortKey: "taskSortDueShort" },
  { value: "title", labelKey: "taskSortTitle", shortKey: "taskSortTitle" },
  { value: "updated", labelKey: "taskSortUpdated", shortKey: "taskSortUpdatedShort" },
];

const FilterChips = ({ filter, setFilter, counts, showProviders, t, accent }) => (
  <div role="radiogroup" aria-label={t("taskFilterLabel")} className="flex min-w-0 items-center gap-1.5">
    {FILTERS.filter((option) => showProviders || option.value === "all").map((option) => {
      const isActive = filter === option.value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={isActive}
          onClick={() => setFilter(option.value)}
          className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${accent.focus} ${
            isActive
              ? `${accent.solid} border-transparent`
              : "border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          }`}
        >
          {t(option.labelKey)}
          <span className={`tabular-nums ${isActive ? "text-white/80" : "text-gray-400 dark:text-slate-500"}`}>
            {counts[option.countKey]}
          </span>
        </button>
      );
    })}
  </div>
);

const SortMenu = ({ sort, setSort, t, accent }) => {
  const selected = SORT_OPTIONS.find((option) => option.value === sort) || SORT_OPTIONS[0];
  return (
    <Select
      value={sort}
      onChange={setSort}
      label={t("taskSortLabel")}
      options={SORT_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
      menuMinWidth={170}
      className="ml-auto shrink-0"
    >
      {({ isOpen, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`${t("taskSortLabel")}: ${t(selected.labelKey)}`}
          className={`flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800 ${accent.focus}`}
        >
          <FilterIcon width={14} height={14} aria-hidden="true" />
          {t(selected.shortKey)}
        </button>
      )}
    </Select>
  );
};

// A quiet line when something's off: offline, or an account that didn't sync.
const TasksStatusLine = ({ failedAccounts, t, accent }) => {
  const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (isOffline) {
    return (
      <div role="status" className="flex items-center gap-1.5 px-1 text-[11px] text-gray-500 dark:text-slate-400">
        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-amber-400" />
        {t("tasksOffline")}
      </div>
    );
  }
  if (!failedAccounts.length) return null;
  const names = failedAccounts
    .map((account) => `${t(account.taskProvider === "google" ? "googleTasks" : "microsoftToDo")}${account.email ? ` (${account.email})` : ""}`)
    .join(", ");
  return (
    <div role="status" className="flex items-center gap-1.5 px-1 text-[11px] text-gray-500 dark:text-slate-400">
      <WarningIcon className="h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
      <span className="min-w-0 truncate">{fillText(t("tasksSyncFailed"), { accounts: names })}</span>
      <button
        type="button"
        onClick={() => failedAccounts.forEach((account) => syncAllTasks({ provider: account.provider, accountId: account.id }))}
        className={`shrink-0 font-medium hover:underline ${accent.text} ${accent.focus}`}
      >
        {t("monthSyncRetry")}
      </button>
    </div>
  );
};

const GroupHeader = ({ group, t, isCollapsible, isOpen, onToggle }) => {
  const label = t(GROUP_LABEL_KEYS[group.id]);
  const className = `flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide ${
    group.id === "overdue" ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-slate-400"
  }`;
  const count = <span className="font-medium tabular-nums opacity-80">{group.tasks.length}</span>;

  if (!isCollapsible) {
    return (
      <h3 className={className}>
        {label} {count}
      </h3>
    );
  }
  return (
    <h3>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} className={`${className} rounded`}>
        {label} {count}
        <DownChevronIcon
          width={12}
          height={12}
          aria-hidden="true"
          className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
    </h3>
  );
};

const EmptyMessage = ({ title, body }) => (
  <div className="flex flex-col items-center gap-1 rounded-xl border border-gray-200 bg-gray-50/60 px-6 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
    <p className="text-sm font-semibold text-gray-900 dark:text-white">{title}</p>
    {body && <p className="text-[13px] text-gray-500 dark:text-slate-400">{body}</p>}
  </div>
);

// The Tasks tab: filter chips and sort, then Overdue / Today / Upcoming /
// No date / Completed (folded away until opened), and New Task.
const TasksTab = ({ query }) => {
  const accent = useAccentClasses();
  const view = useTasksTab({ query });
  const { t, language, today, groups, counts } = view;

  if (!view.connectedAccounts.length && view.unconnectedAccounts.length && !view.isLoading) {
    return (
      <div className="flex-1 min-h-0 overflow-auto" tabIndex={-1}>
        <ConnectTasksEmptyState accounts={view.unconnectedAccounts} t={t} />
      </div>
    );
  }

  const openGroups = groups.filter((group) => group.id !== "completed");
  const completed = groups.find((group) => group.id === "completed");
  const hasAnyTask = view.tasks.length > 0;
  const isFiltered = !!query.trim() || view.filter !== "all";

  let body;
  if (view.isLoading) {
    body = (
      <div aria-label={t("tasksLoadingList")} className="space-y-1">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonEventCard key={index} />
        ))}
      </div>
    );
  } else {
    body = (
      <>
        {!openGroups.length &&
          (isFiltered && hasAnyTask ? (
            <EmptyMessage
              title={query.trim() ? fillText(t("tasksNoMatch"), { query: query.trim() }) : t("tasksNoneHere")}
            />
          ) : (
            <EmptyMessage title={t("tasksEmptyTitle")} body={t("tasksEmptyBody")} />
          ))}
        {openGroups.map((group) => (
          <section key={group.id} aria-label={t(GROUP_LABEL_KEYS[group.id])} className="space-y-1.5">
            <GroupHeader group={group} t={t} />
            <AnimatePresence initial={false}>
              {group.tasks.map((task) => (
                <motion.div
                  key={task.key}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <TaskRow
                    task={task}
                    today={today}
                    language={language}
                    t={t}
                    onToggle={view.toggleTask}
                    onOpen={(item) => openTaskDetail(item.key)}
                    isSaving={view.savingKeys.has(task.key)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </section>
        ))}
        {completed && (
          <section aria-label={t("taskGroupCompleted")} className="space-y-1.5">
            <GroupHeader
              group={completed}
              t={t}
              isCollapsible
              isOpen={view.isCompletedOpen}
              onToggle={() => view.setIsCompletedOpen((open) => !open)}
            />
            {view.isCompletedOpen &&
              completed.tasks.map((task) => (
                <TaskRow
                  key={task.key}
                  task={task}
                  today={today}
                  language={language}
                  t={t}
                  onToggle={view.toggleTask}
                  onOpen={(item) => openTaskDetail(item.key)}
                  isSaving={view.savingKeys.has(task.key)}
                />
              ))}
          </section>
        )}
      </>
    );
  }

  return (
    <div className="relative flex flex-1 min-h-0 flex-col space-y-2">
      <div className="flex items-center gap-2">
        <FilterChips
          filter={view.filter}
          setFilter={view.setFilter}
          counts={counts}
          showProviders={view.connectedProviders.length > 1}
          t={t}
          accent={accent}
        />
        <SortMenu sort={view.sort} setSort={view.setSort} t={t} accent={accent} />
      </div>
      <TasksStatusLine failedAccounts={view.failedAccounts} t={t} accent={accent} />
      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div className="flex-1 min-h-0 space-y-3 overflow-auto pb-14" tabIndex={-1}>
        {view.unconnectedAccounts.length > 0 && (
          <ConnectTasksBanner accounts={view.unconnectedAccounts} t={t} />
        )}
        {body}
      </div>
      {view.connectedAccounts.length > 0 && (
        <CreateEventButton
          className="absolute bottom-1 right-1 z-20"
          label={t("newTask")}
          onClick={openCreateTask}
        />
      )}
    </div>
  );
};

export default TasksTab;
