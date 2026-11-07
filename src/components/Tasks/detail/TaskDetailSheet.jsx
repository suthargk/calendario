import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import dayjs from "dayjs";
import { AnimatePresence } from "framer-motion";
import { useSelector } from "react-redux";

import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import LinkIcon from "../../../assets/icons/LinkIcon";
import MoreIcon from "../../../assets/icons/MoreIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import StarIcon from "../../../assets/icons/StarIcon";
import TrashIcon from "../../../assets/icons/TrashIcon";
import useTimeFormat from "../../../hooks/useTimeFormat";
import { useTranslation } from "../../../i18n";
import { accountKey } from "../../../store/selectors";
import { todayDate } from "../../../store/services/tasks/taskDates";
import {
  getMeetingLinks,
  meetingLinkFromEvent,
  setMeetingLink,
  subscribeMeetingLinks,
  suggestMeetings,
} from "../../../store/services/tasks/taskMeetingLinks";
import { ACCOUNT_PROVIDER_OF_TASK } from "../../../store/services/tasks/taskModel";
import {
  addSubtask,
  deleteTask,
  setSubtaskCompleted,
  setTaskCompleted,
} from "../../../store/services/tasks/taskMutations";
import AlertOverlay from "../../common/AlertOverlay";
import AnchoredPopover from "../../common/AnchoredPopover";
import useAccentClasses from "../../common/useAccentClasses";
import { openEditTask, showAppToast } from "../../CreateEvent/createEventEvents";
import { OverlaySheet } from "../../CreateEvent/parts/SheetFrame";
import { CloseButton, PrimaryButton, SheetFooter } from "../../CreateEvent/parts/ui";
import { formatRelativeTime } from "../../Setting/accountUtils";
import ProviderBadge from "../parts/ProviderBadge";
import { TaskCheckbox } from "../parts/TaskRow";
import { fillText } from "../taskLabels";
import { formatClock, formatReminder, formatShortDate, repeatLabel } from "../sheet/taskSheetLabels";
import useDayEvents from "./useDayEvents";

const CARD = "rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800/60";
const localDate = (event) => dayjs(event.start?.dateTime || event.start?.date).format("YYYY-MM-DD");

const InfoRow = ({ icon, label, children }) => (
  <div className="flex items-start gap-3 py-2 text-[13px]">
    <span className="mt-0.5 text-gray-400 dark:text-slate-500">{icon}</span>
    <span className="w-16 shrink-0 text-gray-500 dark:text-slate-400">{label}</span>
    <span className="min-w-0 flex-1 text-right text-gray-900 dark:text-slate-50">{children}</span>
  </div>
);

const meetingTimes = (link, language, timeFormat) =>
  link.start?.includes("T") && link.end
    ? `${formatClock(link.start, language, timeFormat)} – ${formatClock(link.end, language, timeFormat)}`
    : null;

// Picks the meeting a task is "before": that day's meetings, likely ones first.
const MeetingPicker = ({ task, events, suggestions, current, onPick, t, language, timeFormat }) => {
  const accent = useAccentClasses();
  const suggested = new Set(suggestions.map((event) => event.id));
  const ordered = [...suggestions, ...events.filter((event) => !suggested.has(event.id))];

  return (
    <div className="min-h-0 overflow-y-auto px-3.5 pb-4">
      <h2 className="pb-1 text-[15px] font-semibold text-gray-900 dark:text-slate-50">{t("taskLinkMeeting")}</h2>
      <p className="pb-3 text-[12px] text-gray-500 dark:text-slate-400">
        {task.dueDate ? formatShortDate(task.dueDate, language) : t("taskLinkNeedsDue")}
      </p>
      {task.dueDate && !ordered.length && (
        <p className="py-4 text-center text-[13px] text-gray-500 dark:text-slate-400">{t("taskNoMeetingsThatDay")}</p>
      )}
      <ul className="space-y-1">
        {ordered.map((event) => {
          const link = meetingLinkFromEvent(event);
          const isCurrent = current?.eventId === event.id;
          return (
            <li key={`${event.accountId}-${event.id}`}>
              <button
                type="button"
                aria-pressed={isCurrent}
                onClick={() => onPick(link)}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left ${accent.focus} ${
                  isCurrent ? `${accent.tint} ${accent.border}` : "border-gray-200 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-gray-900 dark:text-slate-50">
                    {event.summary || t("untitledTask")}
                  </span>
                  <span className="block text-[11px] text-gray-500 dark:text-slate-400">
                    {meetingTimes(link, language, timeFormat) || t("allDay")}
                  </span>
                </span>
                {suggested.has(event.id) && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${accent.tint} ${accent.text}`}>
                    {t("taskSuggested")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// One task in full: where it lives, when it's due, the meeting it's for,
// its subtasks / steps (tick and add right here), notes, and Delete / Mark
// complete. Edit (in the … menu) opens the task sheet.
const TaskDetailSheet = ({ task, onClose }) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const accent = useAccentClasses();
  const today = todayDate();
  const links = useSyncExternalStore(subscribeMeetingLinks, getMeetingLinks);
  const sync = useSelector((state) => state.tasks.sync[accountKey(ACCOUNT_PROVIDER_OF_TASK[task.provider], task.accountId)]);
  const dayEvents = useDayEvents(task.dueDate);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [newSubtask, setNewSubtask] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const menuRef = useRef(null);

  const isGoogle = task.provider === "google";
  const link = links[task.key] || null;
  // The linked meeting as it is now, if its day is loaded.
  const linkedEvent = link && dayEvents.find((event) => event.id === link.eventId);
  const shownLink = linkedEvent ? meetingLinkFromEvent(linkedEvent) : link;
  const suggestions = suggestMeetings(task, dayEvents, localDate);
  const done = task.subtasks.filter((item) => item.completed).length;
  const service = t(isGoogle ? "googleTasks" : "microsoftToDo");

  const run = async (work, failureKey = "taskUpdateFailed") => {
    try {
      await work();
    } catch (error) {
      console.log("Task action failed:", error);
      showAppToast(fillText(t(failureKey), { title: task.title || t("untitledTask") }), "error");
    }
  };

  const escapeRef = useRef();
  escapeRef.current = () => {
    if (document.querySelector("[data-anchored-popover]")) return;
    if (isDeleteOpen) return setIsDeleteOpen(false);
    if (isPickerOpen) return setIsPickerOpen(false);
    onClose();
  };
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      escapeRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const pickMeeting = async (next) => {
    setIsPickerOpen(false);
    await setMeetingLink(task.key, next);
  };

  const submitSubtask = async () => {
    const title = newSubtask.trim();
    if (!title) return setIsAdding(false);
    setNewSubtask("");
    await run(() => addSubtask(task, title));
  };

  const meta = [
    task.createdAt
      ? fillText(t("taskCreatedOn"), { date: formatShortDate(task.createdAt, language) })
      : task.updatedAt && fillText(t("taskChangedOn"), { date: formatShortDate(task.updatedAt, language) }),
    sync?.lastSyncedAt && fillText(t("taskSyncedAgo"), { time: formatRelativeTime(sync.lastSyncedAt, t) }),
  ].filter(Boolean);

  const menuItem = `flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] text-gray-900 hover:bg-gray-100 dark:text-slate-50 dark:hover:bg-slate-700 ${accent.focus}`;

  return (
    <>
      <OverlaySheet level={0} isTop={!isPickerOpen} isCompact label={task.title || t("untitledTask")} onDismiss={onClose}>
        <div className="flex items-center gap-2 px-3.5 pb-2">
          <span className="flex min-w-0 items-center gap-1.5 rounded-full border border-gray-200 py-0.5 pl-0.5 pr-2.5 text-[12px] text-gray-600 dark:border-slate-700 dark:text-slate-300">
            <ProviderBadge provider={task.provider} t={t} className="h-5 w-5 justify-center rounded-full" />
            <span className="truncate">{`${service} · ${task.listName}`}</span>
          </span>
          <span className="flex-1" />
          <div ref={menuRef}>
            <button
              type="button"
              aria-label={t("taskMoreOptions")}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((open) => !open)}
              className={`flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600 ${accent.focus}`}
            >
              <MoreIcon width={15} height={15} />
            </button>
          </div>
          <CloseButton onClick={onClose} label={t("close")} />
        </div>

        <div className="min-h-0 space-y-2.5 overflow-y-auto px-3.5 pb-2" tabIndex={-1}>
          <div className="flex items-start gap-3 pt-1">
            <span className="pt-1">
              <TaskCheckbox task={task} t={t} size="h-6 w-6" onToggle={(item, completed) => run(() => setTaskCompleted(item, completed))} />
            </span>
            <h2
              className={`min-w-0 flex-1 text-[18px] font-bold leading-snug ${
                task.completed ? "text-gray-400 line-through dark:text-slate-500" : "text-gray-900 dark:text-slate-50"
              }`}
            >
              {task.title || t("untitledTask")}
            </h2>
            {task.important && (
              <span title={t("taskImportant")} className="pt-1 text-amber-400">
                <StarIcon width={18} height={18} aria-hidden="true" />
                <span className="sr-only">{t("taskImportant")}</span>
              </span>
            )}
          </div>

          <div className={`${CARD} divide-y divide-gray-100 px-3 dark:divide-slate-700`}>
            <InfoRow icon={<CalendarIcon width={15} height={15} />} label={t("taskDue")}>
              {task.dueDate ? (
                <span className={!task.completed && task.dueDate < today ? "font-semibold text-red-500 dark:text-red-400" : "font-semibold"}>
                  {[task.dueDate === today ? t("today") : null, formatShortDate(task.dueDate, language)].filter(Boolean).join(" · ")}
                </span>
              ) : (
                <span className="text-gray-400 dark:text-slate-500">{t("taskNoDueDate")}</span>
              )}
            </InfoRow>
            {task.reminder && (
              <InfoRow icon={<BellOutlineIcon width={15} height={15} />} label={t("taskRemind")}>
                {formatReminder(task.reminder, today, language, timeFormat, t)}
              </InfoRow>
            )}
            {task.recurrence && task.dueDate && (
              <InfoRow icon={<RepeatIcon width={15} height={15} />} label={t("repeat")}>
                {repeatLabel(task.recurrence, task.dueDate, t, language)}
              </InfoRow>
            )}
            {(shownLink || suggestions.length > 0) && (
              <InfoRow icon={<LinkIcon width={15} height={15} />} label={t("taskBefore")}>
                {shownLink ? (
                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(true)}
                    className={`block w-full rounded text-right ${accent.focus}`}
                    aria-label={fillText(t("taskChangeMeeting"), { title: shownLink.title })}
                  >
                    <span className="block truncate font-semibold">{shownLink.title}</span>
                    {meetingTimes(shownLink, language, timeFormat) && (
                      <span className="block text-[11px] text-gray-500 dark:text-slate-400">
                        {meetingTimes(shownLink, language, timeFormat)}
                      </span>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => pickMeeting(meetingLinkFromEvent(suggestions[0]))}
                    className={`inline-flex max-w-full items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-[12px] font-medium ${accent.text} ${accent.border} ${accent.focus}`}
                  >
                    <PlusIcon width={10} height={10} aria-hidden="true" />
                    <span className="truncate">{fillText(t("taskLinkSuggestion"), { title: suggestions[0].summary })}</span>
                  </button>
                )}
              </InfoRow>
            )}
          </div>

          <div className={`${CARD} p-3`}>
            <div className="flex items-center">
              <h3 className="flex-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">
                {t(isGoogle ? "taskSubtasks" : "taskSteps")}
              </h3>
              {task.subtasks.length > 0 && (
                <span className="text-[12px] text-gray-500 dark:text-slate-400">
                  {fillText(t("taskProgressOf"), { done, total: task.subtasks.length })}
                </span>
              )}
            </div>
            {task.subtasks.length > 0 && (
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={task.subtasks.length}
                aria-valuenow={done}
                aria-label={fillText(t("taskSubtasksDone"), { done, total: task.subtasks.length })}
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700"
              >
                <div className={`h-full rounded-full transition-[width] ${accent.fill}`} style={{ width: `${(done / task.subtasks.length) * 100}%` }} />
              </div>
            )}
            <ul className="mt-2 space-y-1">
              {task.subtasks.map((item) => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[13px]">
                    <input
                      type="checkbox"
                      checked={!!item.completed}
                      disabled={item.id.startsWith("local-")}
                      onChange={(e) => run(() => setSubtaskCompleted(task, item.id, e.target.checked))}
                      className="h-4 w-4 shrink-0"
                    />
                    <span className={item.completed ? "text-gray-400 line-through dark:text-slate-500" : "text-gray-900 dark:text-slate-50"}>
                      {item.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {isAdding ? (
              <input
                autoFocus
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitSubtask();
                  }
                }}
                onBlur={submitSubtask}
                placeholder={t(isGoogle ? "taskAddSubtask" : "taskAddStep")}
                aria-label={t(isGoogle ? "taskAddSubtask" : "taskAddStep")}
                className="mt-1 w-full rounded-md border border-gray-200 bg-transparent px-2 py-1 text-[13px] text-gray-900 outline-none dark:border-slate-700 dark:text-slate-50"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className={`mt-1 flex items-center gap-1.5 rounded py-1 text-[13px] font-semibold ${accent.text} ${accent.focus}`}
              >
                <PlusIcon width={12} height={12} aria-hidden="true" />
                {t(isGoogle ? "taskAddSubtask" : "taskAddStep")}
              </button>
            )}
          </div>

          {task.notes && (
            <div className={`${CARD} p-3`}>
              <h3 className="mb-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">{t("taskNotes")}</h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-gray-700 dark:text-slate-300">{task.notes}</p>
            </div>
          )}

          <p className="flex flex-wrap items-center gap-x-1 px-1 text-[11px] text-gray-500 dark:text-slate-400">
            {meta.length > 0 && <span>{meta.join(" · ")}</span>}
            <a
              href={task.webLink}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-0.5 font-semibold underline ${accent.text} ${accent.focus}`}
            >
              {t(isGoogle ? "openInGoogleTasks" : "openInToDo")}
              <ExternalLinkIcon width={10} height={10} aria-hidden="true" />
            </a>
          </p>
        </div>

        <SheetFooter>
          <button
            type="button"
            aria-label={t("taskDelete")}
            title={t("taskDelete")}
            onClick={() => setIsDeleteOpen(true)}
            className={`flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 ${accent.focus}`}
          >
            <TrashIcon width={16} height={16} />
          </button>
          <PrimaryButton onClick={() => run(() => setTaskCompleted(task, !task.completed))}>
            {t(task.completed ? "taskMarkNotComplete" : "taskMarkComplete")}
          </PrimaryButton>
        </SheetFooter>
      </OverlaySheet>

      <AnimatePresence>
        {isMenuOpen && (
          <AnchoredPopover anchorRef={menuRef} label={t("taskMoreOptions")} onClose={() => setIsMenuOpen(false)} width={200}>
            <div role="menu" className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                className={menuItem}
                onClick={() => {
                  setIsMenuOpen(false);
                  onClose();
                  openEditTask(task);
                }}
              >
                {t("editTask")}
              </button>
              <button
                type="button"
                role="menuitem"
                className={menuItem}
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsPickerOpen(true);
                }}
              >
                {t(link ? "taskChangeMeetingMenu" : "taskLinkMeeting")}
              </button>
              {link && (
                <button
                  type="button"
                  role="menuitem"
                  className={menuItem}
                  onClick={() => {
                    setIsMenuOpen(false);
                    pickMeeting(null);
                  }}
                >
                  {t("taskUnlinkMeeting")}
                </button>
              )}
              <a role="menuitem" href={task.webLink} target="_blank" rel="noreferrer" className={menuItem}>
                {t(isGoogle ? "openInGoogleTasks" : "openInToDo")}
              </a>
            </div>
          </AnchoredPopover>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPickerOpen && (
          <OverlaySheet level={1} isTop isCompact label={t("taskLinkMeeting")} onDismiss={() => setIsPickerOpen(false)}>
            <MeetingPicker
              task={task}
              events={dayEvents}
              suggestions={suggestions}
              current={link}
              onPick={pickMeeting}
              t={t}
              language={language}
              timeFormat={timeFormat}
            />
          </OverlaySheet>
        )}
      </AnimatePresence>

      <AlertOverlay
        isAlertOverlayOpen={isDeleteOpen}
        setIsAlertOverlayOpen={setIsDeleteOpen}
        icon={<TrashIcon width={20} height={20} className="text-red-500" />}
        title={t("taskDeleteTitle")}
        description={fillText(t("taskDeleteBody"), { title: task.title || t("untitledTask"), service })}
        footerAction={
          <div className="flex gap-2 p-3">
            <button
              type="button"
              onClick={() => setIsDeleteOpen(false)}
              className="w-full rounded-lg border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={isWorking}
              onClick={async () => {
                setIsWorking(true);
                setIsDeleteOpen(false);
                onClose();
                await run(async () => {
                  await deleteTask(task);
                  showAppToast(t("taskDeleted"));
                }, "taskDeleteFailed");
              }}
              className="w-full rounded-lg border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:bg-red-400 disabled:opacity-60 dark:border-red-600 dark:bg-red-600"
            >
              {t("taskDelete")}
            </button>
          </div>
        }
      />
    </>
  );
};

export default TaskDetailSheet;
