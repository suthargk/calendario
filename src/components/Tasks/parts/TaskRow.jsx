import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import StarIcon from "../../../assets/icons/StarIcon";
import { bgColor } from "../../../color";
import { getSubtaskProgress } from "../../../store/services/tasks/taskGrouping";
import useAccentClasses from "../../common/useAccentClasses";
import { fillText, formatTaskDue } from "../taskLabels";
import ProviderBadge from "./ProviderBadge";

const META_ICON = { width: 12, height: 12, className: "shrink-0", "aria-hidden": true };

const ListIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);

// The round checkbox. Checking a task shows at once; saving happens behind.
export const TaskCheckbox = ({ task, onToggle, disabled, t, size = "h-5 w-5" }) => {
  const accent = useAccentClasses();
  // Just checked off, still in its old place for a moment.
  const isChecked = task.completed || !!task.isJustCompleted;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      aria-label={fillText(t(isChecked ? "markTaskIncomplete" : "markTaskComplete"), {
        title: task.title || t("untitledTask"),
      })}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(task, !isChecked);
      }}
      className={`group/check flex ${size} shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:cursor-wait ${accent.focus} ${
        isChecked
          ? `${accent.fill} border-transparent text-white`
          : "border-gray-300 text-transparent hover:border-gray-400 hover:text-gray-300 dark:border-slate-500 dark:hover:border-slate-400 dark:hover:text-slate-500"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </button>
  );
};

// One task in the Tasks tab: checkbox, title, then what's known about it —
// due date (red once overdue), reminder and repeat, subtask progress, its
// list and service — and a star when it's important.
const TaskRow = ({ task, today, language, t, onToggle, onOpen, isSaving }) => {
  const accent = useAccentClasses();
  const isOverdue = !task.completed && task.dueDate && task.dueDate < today;
  const due = formatTaskDue(task.dueDate, today, language, t);
  const progress = getSubtaskProgress(task);

  return (
    <div
      className={`relative flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:border-gray-300 dark:hover:border-slate-600 ${
        task.completed
          ? "border-gray-100 bg-gray-50/60 dark:border-slate-800 dark:bg-slate-800/30"
          : "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800/60"
      }`}
    >
      {/* The whole row opens the task; the checkbox sits above it as a
          control of its own. */}
      <button
        type="button"
        onClick={() => onOpen(task)}
        aria-label={fillText(t("openTask"), { title: task.title || t("untitledTask") })}
        className={`absolute inset-0 rounded-xl ${accent.focus}`}
      />
      <span className="relative pt-0.5">
        <TaskCheckbox task={task} onToggle={onToggle} disabled={isSaving} t={t} />
      </span>

      <div className="pointer-events-none min-w-0 flex-1">
        <p
          className={`truncate text-[14px] font-medium leading-snug transition-colors ${
            task.completed || task.isJustCompleted
              ? "text-gray-400 line-through dark:text-slate-500"
              : "text-gray-900 dark:text-slate-50"
          }`}
        >
          {task.title || t("untitledTask")}
        </p>

        <div className="mt-1 flex min-w-0 items-center gap-2 text-[12px] text-gray-500 dark:text-slate-400">
          {due && (
            <span
              className={`flex shrink-0 items-center gap-1 ${
                isOverdue ? "text-red-500 dark:text-red-400" : ""
              }`}
            >
              <CalendarIcon {...META_ICON} />
              {due}
            </span>
          )}
          {task.reminder && (
            <span title={t("taskHasReminder")} className="flex shrink-0">
              <BellOutlineIcon {...META_ICON} />
              <span className="sr-only">{t("taskHasReminder")}</span>
            </span>
          )}
          {task.recurrence && (
            <span title={t("taskRepeats")} className="flex shrink-0">
              <RepeatIcon {...META_ICON} />
              <span className="sr-only">{t("taskRepeats")}</span>
            </span>
          )}
          {progress && (
            <span
              className="flex shrink-0 items-center gap-1 tabular-nums"
              aria-label={fillText(t("taskSubtasksDone"), progress)}
            >
              <ListIcon />
              {progress.done}/{progress.total}
            </span>
          )}
          <span className="flex min-w-0 items-center gap-1">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${bgColor[task.listColor]?.light ?? "bg-gray-400"} ${bgColor[task.listColor]?.darkMode ?? ""}`}
            />
            <span className="truncate">{task.listName}</span>
          </span>
          <ProviderBadge provider={task.provider} t={t} />
        </div>
      </div>

      {task.important && (
        <span title={t("taskImportant")} className="pointer-events-none pt-0.5 text-amber-400">
          <StarIcon width={16} height={16} aria-hidden="true" />
          <span className="sr-only">{t("taskImportant")}</span>
        </span>
      )}
    </div>
  );
};

export default TaskRow;
