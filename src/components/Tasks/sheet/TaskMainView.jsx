import { useLayoutEffect, useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CloseIcon from "../../../assets/icons/CloseIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import PlusIcon from "../../../assets/icons/PlusIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import StarIcon from "../../../assets/icons/StarIcon";
import TaskIcon from "../../../assets/icons/TaskIcon";
import { bgColor } from "../../../color";
import Tab from "../../CalendarEvents/CalendarTabSection/Tab";
import useAccentClasses from "../../common/useAccentClasses";
import { useCreateEvent } from "../../CreateEvent/CreateEventContext";
import DatePopover from "../../CreateEvent/parts/DatePopover";
import { SwitchFields } from "../../CreateEvent/parts/SheetFrame";
import { PrimaryButton, SectionLabel, SheetBody, SheetFooter, SheetHeader } from "../../CreateEvent/parts/ui";
import ProviderBadge from "../parts/ProviderBadge";
import { fillText } from "../taskLabels";
import { quickDueDates } from "./taskForm";
import { formatReminder, formatShortDate, repeatLabel } from "./taskSheetLabels";

const CARD = "rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800/60";

const ListGlyph = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);

// Title, with the Important star for To Do (Google Tasks has no importance).
const TitleField = () => {
  const accent = useAccentClasses();
  const { form, setField, t } = useCreateEvent();
  const [isFocused, setIsFocused] = useState(false);
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title]);

  return (
    <div
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
        isFocused ? `${accent.tint} ${accent.border}` : "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800"
      }`}
    >
      <span aria-hidden="true" className={`flex h-[22px] shrink-0 items-center ${isFocused ? accent.text : "text-gray-500 dark:text-slate-400"}`}>
        <TaskIcon width={17} height={17} />
      </span>
      <textarea
        ref={ref}
        autoFocus
        rows={1}
        value={form.title}
        onChange={(e) => setField({ title: e.target.value.replace(/\s*\n\s*/g, " ") })}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
        placeholder={t("taskTitlePlaceholder")}
        aria-label={t("taskTitlePlaceholder")}
        className="min-w-0 flex-1 resize-none overflow-hidden break-words bg-transparent py-0.5 text-[14px] font-medium leading-snug text-gray-900 outline-none placeholder:font-normal placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
      />
      {form.provider === "microsoft" && (
        <button
          type="button"
          aria-pressed={form.important}
          aria-label={t("markImportant")}
          title={t("markImportant")}
          onClick={() => setField({ important: !form.important })}
          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md transition-colors ${accent.focus} ${
            form.important ? "bg-amber-400/20 text-amber-400" : "text-gray-300 hover:text-gray-400 dark:text-slate-600 dark:hover:text-slate-500"
          }`}
        >
          <StarIcon width={15} height={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

// Save to: Google Tasks or To Do, each with the account it'd go to.
const SaveTo = () => {
  const accent = useAccentClasses();
  const { form, dispatch, targets, isEditing, t } = useCreateEvent();

  const options = ["google", "microsoft"].map((provider) => ({
    provider,
    target:
      (form.provider === provider && targets.find((item) => item.accountProvider === form.accountProvider && item.accountId === form.accountId)) ||
      targets.find((item) => item.provider === provider),
  }));

  return (
    <div>
      <SectionLabel>{t("taskSaveTo")}</SectionLabel>
      <div role="radiogroup" aria-label={t("taskSaveTo")} className="grid grid-cols-2 gap-2">
        {options.map(({ provider, target }) => {
          const isSelected = form.provider === provider;
          const isDisabled = !target || (isEditing && !isSelected);
          return (
            <button
              key={provider}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={isDisabled}
              onClick={() => !isSelected && dispatch({ type: "setTarget", target })}
              className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed ${accent.focus} ${
                isSelected
                  ? `${accent.tint} ${accent.border}`
                  : `border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${isDisabled ? "opacity-50" : "hover:bg-gray-50 dark:hover:bg-slate-700/60"}`
              }`}
            >
              <ProviderBadge provider={provider} t={t} className="h-6 w-6 justify-center rounded-md text-[11px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-gray-900 dark:text-slate-50">
                  {t(provider === "google" ? "googleTasks" : "taskToDoShort")}
                </span>
                <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                  {target ? target.email || t(provider === "google" ? "taskFilterGoogle" : "taskFilterOutlook") : t("taskNotConnected")}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const ListRow = () => {
  const accent = useAccentClasses();
  const { form, currentTarget, go, t } = useCreateEvent();
  const list = currentTarget?.lists.find((item) => item.id === form.listId);

  return (
    <button
      type="button"
      onClick={() => go("list")}
      disabled={!currentTarget}
      className={`flex w-full items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-[13px] hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/60 ${accent.focus}`}
    >
      <span className="text-gray-500 dark:text-slate-400">
        <ListGlyph />
      </span>
      <span className="flex-1 text-gray-500 dark:text-slate-400">{t("taskList")}</span>
      {list ? (
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-50">
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${bgColor[list.color]?.light ?? "bg-gray-400"} ${bgColor[list.color]?.darkMode ?? ""}`} />
          <span className="truncate">{list.title}</span>
        </span>
      ) : (
        <span className="text-gray-400 dark:text-slate-500">{t("taskListsLoading")}</span>
      )}
      <NextChevron width={6} height={10} className="shrink-0 text-gray-400 dark:text-slate-500" />
    </button>
  );
};

// A row inside the Due card: glyph, label, a pill with the value, chevron.
const DueCardRow = ({ icon, label, value, onClick, disabled, muted }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-2.5 rounded-md py-1.5 text-left text-[13px] disabled:cursor-not-allowed ${accent.focus}`}
    >
      <span className={muted ? "text-gray-300 dark:text-slate-600" : "text-gray-500 dark:text-slate-400"}>{icon}</span>
      <span className={`flex-1 ${muted ? "text-gray-400 dark:text-slate-500" : "text-gray-900 dark:text-slate-50"}`}>{label}</span>
      {muted ? (
        <span className="text-[12px] text-gray-400 dark:text-slate-500">{value}</span>
      ) : value ? (
        <span className={`max-w-[60%] truncate rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${accent.tint} ${accent.text}`}>
          {value}
        </span>
      ) : (
        <span className="text-[12px] text-gray-400 dark:text-slate-500">—</span>
      )}
      {!muted && <NextChevron width={6} height={10} className="shrink-0 text-gray-400 dark:text-slate-500" />}
    </button>
  );
};

const DueCard = () => {
  const accent = useAccentClasses();
  const { form, dispatch, go, t, language, timeFormat, today, targets } = useCreateEvent();
  const pickRef = useRef(null);
  const [isPickOpen, setIsPickOpen] = useState(false);
  const quick = quickDueDates(today);
  const isCustomDate = form.dueDate && !Object.values(quick).includes(form.dueDate);
  const isGoogle = form.provider === "google";
  const toDoTarget = targets.find((target) => target.provider === "microsoft");
  const weekday = (date) => new Intl.DateTimeFormat(language, { weekday: "short" }).format(new Date(`${date}T12:00`));

  const chips = [
    { id: "today", label: t("today"), sub: weekday(quick.today), date: quick.today },
    { id: "tomorrow", label: t("tomorrow"), sub: weekday(quick.tomorrow), date: quick.tomorrow },
    { id: "nextWeek", label: t("taskNextWeekShort"), sub: weekday(quick.nextWeek), date: quick.nextWeek },
  ];
  const chipClass = (isOn) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg border px-0.5 py-1.5 text-center transition-colors ${accent.focus} ${
      isOn ? `${accent.tint} ${accent.border}` : "border-gray-200 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-700/60"
    }`;

  return (
    <div className={`${CARD} space-y-2.5 p-3`}>
      <div className="flex items-center gap-2">
        <span className="text-gray-700 dark:text-slate-200">
          <CalendarIcon width={16} height={16} aria-hidden="true" />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">{t("taskDue")}</span>
        <span className="text-[12px] text-gray-500 dark:text-slate-400">
          {form.dueDate ? formatShortDate(form.dueDate, language) : t("taskNoDueDate")}
        </span>
      </div>

      <div role="group" aria-label={t("taskDue")} className="flex gap-1.5">
        {chips.map((chip) => {
          const isOn = form.dueDate === chip.date;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={isOn}
              // A second press clears the due date.
              onClick={() => dispatch({ type: "setDue", dueDate: isOn ? null : chip.date })}
              className={chipClass(isOn)}
            >
              <span className={`block w-full truncate text-[12px] font-semibold tracking-tight ${isOn ? accent.text : "text-gray-900 dark:text-slate-50"}`}>{chip.label}</span>
              <span className="block text-[11px] text-gray-500 dark:text-slate-400">{chip.sub}</span>
            </button>
          );
        })}
        <div ref={pickRef} className="flex w-12 shrink-0">
          <button
            type="button"
            aria-pressed={!!isCustomDate}
            aria-expanded={isPickOpen}
            aria-label={t("taskPickDate")}
            onClick={() => setIsPickOpen((open) => !open)}
            className={chipClass(isCustomDate || isPickOpen)}
          >
            <CalendarIcon width={14} height={14} aria-hidden="true" className={isCustomDate ? accent.text : "text-gray-600 dark:text-slate-300"} />
            <span className="block w-full truncate text-[11px] text-gray-500 dark:text-slate-400">
              {isCustomDate ? formatShortDate(form.dueDate, language).replace(/^[^,]+,\s*/, "") : t("taskPick")}
            </span>
          </button>
        </div>
        <AnimatePresence>
          {isPickOpen && (
            <DatePopover
              anchorRef={pickRef}
              value={form.dueDate || today}
              language={language}
              labels={{ title: t("taskPickDate"), previousMonth: t("previousMonth"), nextMonth: t("nextMonth") }}
              onSelect={(date) => {
                dispatch({ type: "setDue", dueDate: date });
                setIsPickOpen(false);
              }}
              onClose={() => setIsPickOpen(false)}
            />
          )}
        </AnimatePresence>
      </div>

      <div className="border-t border-gray-100 pt-1 dark:border-slate-700">
        <DueCardRow
          icon={<BellOutlineIcon width={16} height={16} aria-hidden="true" />}
          label={t("remindMe")}
          muted={isGoogle}
          disabled={isGoogle}
          value={isGoogle ? t("taskNotInGoogle") : formatReminder(form.reminder, today, language, timeFormat, t)}
          onClick={() => go("reminder")}
        />
        <DueCardRow
          icon={<RepeatIcon width={16} height={16} aria-hidden="true" />}
          label={t("repeat")}
          value={form.recurrence && form.dueDate ? repeatLabel(form.recurrence, form.dueDate, t, language) : null}
          onClick={() => go("repeat")}
        />
      </div>

      {isGoogle && form.recurrence && (
        <p className="flex gap-2 rounded-lg bg-gray-50 px-2.5 py-2 text-[11px] leading-relaxed text-gray-600 dark:bg-slate-900/60 dark:text-slate-300">
          <AlertCircleIcon width={14} height={14} className={`mt-0.5 shrink-0 ${accent.text}`} aria-hidden="true" />
          <span>
            {t("taskGoogleRepeatNote")}
            {toDoTarget && (
              <>
                {" "}
                {t("taskNeedReminder")}{" "}
                <button
                  type="button"
                  onClick={() => dispatch({ type: "setTarget", target: toDoTarget })}
                  className={`font-semibold underline ${accent.text} ${accent.focus}`}
                >
                  {t("taskSaveToToDo")}
                </button>
              </>
            )}
          </span>
        </p>
      )}
    </div>
  );
};

// Subtasks (Google) or Steps (To Do): tick, rename, remove, add.
const SubtasksCard = () => {
  const accent = useAccentClasses();
  const { form, dispatch, t } = useCreateEvent();
  const [draft, setDraft] = useState("");
  const isGoogle = form.provider === "google";
  const done = form.subtasks.filter((item) => item.completed).length;

  const add = () => {
    if (!draft.trim()) return;
    dispatch({ type: "addSubtask", title: draft.trim() });
    setDraft("");
  };

  return (
    <div className={`${CARD} p-3`}>
      <div className="mb-1.5 flex items-center">
        <h3 className="flex-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">
          {t(isGoogle ? "taskSubtasks" : "taskSteps")}
        </h3>
        {form.subtasks.length > 0 && (
          <span className="text-[12px] text-gray-500 dark:text-slate-400">
            {fillText(t("taskProgressOf"), { done, total: form.subtasks.length })}
          </span>
        )}
      </div>
      <ul className="space-y-0.5">
        {form.subtasks.map((item, index) => (
          <li key={item.id || `new-${index}`} className="group flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={!!item.completed}
              onChange={(e) => dispatch({ type: "updateSubtask", index, patch: { completed: e.target.checked } })}
              aria-label={fillText(t("markTaskComplete"), { title: item.title })}
              className="h-4 w-4 shrink-0 rounded border-gray-300 accent-current"
            />
            <input
              value={item.title}
              onChange={(e) => dispatch({ type: "updateSubtask", index, patch: { title: e.target.value } })}
              aria-label={t(isGoogle ? "taskSubtaskTitle" : "taskStepTitle")}
              className={`min-w-0 flex-1 rounded bg-transparent py-1 text-[13px] outline-none ${
                item.completed ? "text-gray-400 line-through dark:text-slate-500" : "text-gray-900 dark:text-slate-50"
              }`}
            />
            <button
              type="button"
              onClick={() => dispatch({ type: "removeSubtask", index })}
              aria-label={fillText(t("taskRemoveSubtask"), { title: item.title })}
              className={`shrink-0 rounded p-1 text-gray-300 opacity-0 hover:text-gray-500 focus:opacity-100 group-hover:opacity-100 dark:text-slate-600 dark:hover:text-slate-400 ${accent.focus}`}
            >
              <CloseIcon width={11} height={11} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex items-center gap-2.5">
        <span className={accent.text}>
          <PlusIcon width={14} height={14} aria-hidden="true" />
        </span>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={t(isGoogle ? "taskAddSubtask" : "taskAddStep")}
          aria-label={t(isGoogle ? "taskAddSubtask" : "taskAddStep")}
          className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
        />
      </div>
    </div>
  );
};

const NotesCard = () => {
  const { form, setField, t } = useCreateEvent();
  return (
    <label className={`${CARD} block p-3`}>
      <span className="mb-1 block text-[13px] font-semibold text-gray-900 dark:text-slate-50">{t("taskNotes")}</span>
      <textarea
        rows={3}
        value={form.notes}
        onChange={(e) => setField({ notes: e.target.value })}
        placeholder={t("taskNotesPlaceholder")}
        className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
      />
    </label>
  );
};

// The task form: title, where it's saved, when it's due (with reminder and
// repeat as the service allows), subtasks or steps, notes.
const TaskMainView = () => {
  const { t, isEditing, requestClose, switchToEvent, switchEntryRef, formError, submit, isSubmitting, submitError } = useCreateEvent();

  return (
    <>
      <SheetHeader title={t(isEditing ? "editTask" : "newTaskTitle")} onClose={requestClose} closeLabel={t("close")} />
      <SheetBody className="space-y-2.5">
        {!isEditing && (
          <div role="tablist" aria-label={t("eventOrTask")} className="mx-auto flex h-8 w-full rounded-lg bg-gray-50 p-[3px] shadow-inner dark:bg-slate-700">
            <Tab id={1} label={t("eventTab")} value="Event" className="px-5" handleTab={switchToEvent} tabActive="Task" layoutId="create_event_type" />
            <Tab id={2} label={t("taskTab")} value="Task" className="px-5" handleTab={() => {}} tabActive="Task" layoutId="create_event_type" />
          </div>
        )}
        <SwitchFields switchEntryRef={switchEntryRef} className="space-y-2.5">
          <TitleField />
          <SaveTo />
          <ListRow />
          <DueCard />
          <SubtasksCard />
          <NotesCard />
        </SwitchFields>
      </SheetBody>
      {submitError && (
        <p role="alert" className="px-4 text-[12px] text-red-600 dark:text-red-400">
          {submitError}
        </p>
      )}
      <SheetFooter>
        <PrimaryButton onClick={submit} disabled={!!formError || isSubmitting}>
          {t(isSubmitting ? "taskSaving" : isEditing ? "taskSave" : "createTask")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default TaskMainView;
