import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { AnimatePresence, motion, useDragControls } from "framer-motion";

import WarningIcon from "../../../assets/icons/WarningIcon";
import useTimeFormat from "../../../hooks/useTimeFormat";
import { useTranslation } from "../../../i18n";
import { createTask, updateTask } from "../../../store/services/tasks/taskMutations";
import { todayDate } from "../../../store/services/tasks/taskDates";
import AlertOverlay from "../../common/AlertOverlay";
import { CreateEventContext } from "../../CreateEvent/CreateEventContext";
import { showAppToast } from "../../CreateEvent/createEventEvents";
import {
  DISMISS_DRAG_PX,
  OverlaySheet,
  PANEL_CLASS,
  PANEL_ENTER,
  PANEL_TRANSITION,
  useSwitchEntry,
} from "../../CreateEvent/parts/SheetFrame";
import { fillText } from "../taskLabels";
import useTaskTargets from "../useTaskTargets";
import {
  createTaskForm,
  formFromTask,
  formToDraft,
  getTaskFormError,
  LAST_TARGET_KEY,
  taskFormReducer,
} from "./taskForm";
import TaskCustomRepeatView from "./TaskCustomRepeatView";
import TaskListView from "./TaskListView";
import TaskMainView from "./TaskMainView";
import TaskReminderView from "./TaskReminderView";
import TaskRepeatView from "./TaskRepeatView";

const VIEWS = {
  main: TaskMainView,
  list: TaskListView,
  reminder: TaskReminderView,
  repeat: TaskRepeatView,
  customRepeat: TaskCustomRepeatView,
};
// Pages stacked as sheets over the form, and the ones short enough to hug
// their content.
const OVERLAY_VIEWS = new Set(["reminder", "repeat", "customRepeat"]);
const COMPACT_OVERLAYS = new Set(["reminder", "customRepeat"]);
const OVERLAY_LABEL_KEYS = { reminder: "remindMe", repeat: "repeat", customRepeat: "taskCustomRepeat" };

const readLastTarget = () => {
  try {
    return JSON.parse(localStorage.getItem(LAST_TARGET_KEY));
  } catch {
    return null;
  }
};

const rememberTarget = (form) => {
  try {
    localStorage.setItem(
      LAST_TARGET_KEY,
      JSON.stringify({ accountKey: `${form.accountProvider}:${form.accountId}`, listId: form.listId }),
    );
  } catch {
    // Just not remembered.
  }
};

const toDateString = ({ year, month, date }) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(date).padStart(2, "0")}`;

// The create/edit sheet's Task side (the Event side is CreateEvent/index.jsx's
// SheetContent; the host swaps between them). Same frame, same stacked
// pages; its own draft (taskForm.js).
//
//   task:          the task being edited, or null for a new one
//   initialTitle:  carried over from the Event side when switching
//   isSwitch:      the panel is already up — don't slide it in again
const TaskSheetContent = ({ task, selectedDate, initialTitle = "", isSwitch = false, onSwitchToEvent, onClose }) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const dragControls = useDragControls();
  const switchEntryRef = useSwitchEntry(isSwitch);
  const targets = useTaskTargets();
  const today = todayDate();
  const isEditing = Boolean(task);

  const [form, dispatch] = useReducer(taskFormReducer, undefined, () =>
    task
      ? formFromTask(task)
      : createTaskForm({
          targets,
          preferred: readLastTarget(),
          selectedDate: selectedDate ? toDateString(selectedDate) : today,
          today,
          title: initialTitle,
        }),
  );
  const initialSnapshot = useRef(JSON.stringify(task ? form : { ...form, title: "" }));
  const [stack, setStack] = useState([{ name: "main" }]);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // A new task's account may only now have loaded its lists.
  const currentTarget = targets.find(
    (target) => target.accountProvider === form.accountProvider && target.accountId === form.accountId,
  );
  useEffect(() => {
    if (!isEditing && currentTarget && !form.listId && currentTarget.lists.length) {
      dispatch({ type: "setTarget", target: currentTarget });
    }
  }, [isEditing, currentTarget, form.listId]);

  const isDirty = JSON.stringify(form) !== initialSnapshot.current;
  const formError = getTaskFormError(form);

  const go = (name, params = {}) => setStack((current) => [...current, { name, ...params }]);
  const back = (steps) => {
    const count = Number.isInteger(steps) ? steps : 1;
    setStack((current) => current.slice(0, Math.max(1, current.length - count)));
  };
  const requestClose = () => (isDirty ? setIsDiscardOpen(true) : onClose());

  const submit = async () => {
    if (formError || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const draft = formToDraft(form);
    try {
      if (isEditing) {
        await updateTask(task, draft);
        showAppToast(t("taskSaved"));
      } else {
        await createTask(draft);
        rememberTarget(form);
        const list = currentTarget?.lists.find((item) => item.id === form.listId);
        showAppToast(fillText(t("taskAddedTo"), { list: list?.title || "" }));
      }
      onClose();
    } catch (error) {
      console.log("Unable to save task:", error);
      setSubmitError(t(isEditing ? "taskSaveFailed" : "taskCreateFailed"));
      setIsSubmitting(false);
    }
  };

  const escapeRef = useRef();
  escapeRef.current = () => {
    if (document.querySelector("[data-anchored-popover]")) return;
    if (isDiscardOpen) return setIsDiscardOpen(false);
    if (stack.length > 1) return back(1);
    requestClose();
  };
  const submitRef = useRef();
  submitRef.current = () => {
    if (stack.length === 1) submit();
  };
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        escapeRef.current();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") e.stopPropagation();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const contextValue = useMemo(
    () => ({
      form,
      dispatch,
      setField: (patch) => dispatch({ type: "set", patch }),
      go,
      back,
      requestClose,
      t,
      language,
      timeFormat,
      today,
      targets,
      currentTarget,
      isEditing,
      formError,
      submit,
      isSubmitting,
      submitError,
      switchToEvent: () => onSwitchToEvent?.(form.title),
      switchEntryRef,
    }),
    // go/back/requestClose/submit only close over stable setters and the values listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form, t, language, timeFormat, today, targets, currentTarget, isEditing, formError, isSubmitting, submitError, isDirty],
  );

  const overlayDepth = stack.length - 1 - stack.findLastIndex((entry) => !OVERLAY_VIEWS.has(entry.name));
  const baseIndex = stack.length - 1 - overlayDepth;
  const baseView = stack[baseIndex];
  const BaseView = VIEWS[baseView.name];
  const overlayEntries = stack.slice(baseIndex + 1);

  return (
    <CreateEventContext.Provider value={contextValue}>
      <div aria-hidden="true" onClick={requestClose} className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t(isEditing ? "editTask" : "newTaskTitle")}
        initial={isEditing || isSwitch ? false : PANEL_ENTER}
        animate={{ y: 0 }}
        exit={PANEL_ENTER}
        transition={PANEL_TRANSITION}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > DISMISS_DRAG_PX) requestClose();
        }}
        className={PANEL_CLASS}
      >
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
        </div>
        <motion.div
          key={`${baseView.name}-${baseIndex}`}
          initial={switchEntryRef.current ? false : { opacity: 0, x: baseIndex > 0 ? 24 : 0 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          inert={overlayEntries.length ? "" : undefined}
          className="flex min-h-0 flex-1 flex-col"
        >
          <BaseView view={baseView} />
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {overlayEntries.map((entry, level) => {
          const OverlayView = VIEWS[entry.name];
          return (
            <OverlaySheet
              key={`${entry.name}-${baseIndex + 1 + level}`}
              level={level}
              isTop={level === overlayEntries.length - 1}
              isCompact={COMPACT_OVERLAYS.has(entry.name)}
              label={t(OVERLAY_LABEL_KEYS[entry.name])}
              onDismiss={() => back()}
            >
              <OverlayView view={entry} />
            </OverlaySheet>
          );
        })}
      </AnimatePresence>

      <AlertOverlay
        isAlertOverlayOpen={isDiscardOpen}
        setIsAlertOverlayOpen={setIsDiscardOpen}
        icon={<WarningIcon width={20} height={20} className="text-amber-500" />}
        title={t(isEditing ? "discardChangesTitle" : "discardTaskTitle")}
        description={t("discardEventDescription")}
        footerAction={
          <div className="flex gap-2 p-3">
            <button
              type="button"
              onClick={() => setIsDiscardOpen(false)}
              className="w-full rounded-lg border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
            >
              {t("keepEditing")}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDiscardOpen(false);
                onClose();
              }}
              className="w-full rounded-lg border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:bg-red-400 dark:border-red-600 dark:bg-red-600"
            >
              {t("discard")}
            </button>
          </div>
        }
      />
    </CreateEventContext.Provider>
  );
};

export default TaskSheetContent;
