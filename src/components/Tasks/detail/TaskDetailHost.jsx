import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";
import { useSelector } from "react-redux";

import { selectAllTasks } from "../../../store/selectors";
import { OPEN_TASK_DETAIL } from "../../CreateEvent/createEventEvents";
import TaskDetailSheet from "./TaskDetailSheet";

// Shows a task's detail sheet when a row asks for it (openTaskDetail), and
// keeps it showing the task as it changes. Once the task is gone (deleted
// here or elsewhere), so is the sheet.
const TaskDetailHost = () => {
  const [taskKey, setTaskKey] = useState(null);
  const task = useSelector((state) => (taskKey ? selectAllTasks(state).find((item) => item.key === taskKey) : null));

  useEffect(() => {
    const open = (e) => setTaskKey(e.detail?.taskKey || null);
    window.addEventListener(OPEN_TASK_DETAIL, open);
    return () => window.removeEventListener(OPEN_TASK_DETAIL, open);
  }, []);

  useEffect(() => {
    if (taskKey && !task) setTaskKey(null);
  }, [taskKey, task]);

  const appEl = document.querySelector(".app");
  if (!appEl) return null;

  return createPortal(
    <AnimatePresence>
      {task && (
        <motion.div
          key="task-detail"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-30"
        >
          <TaskDetailSheet task={task} onClose={() => setTaskKey(null)} />
        </motion.div>
      )}
    </AnimatePresence>,
    appEl,
  );
};

export default TaskDetailHost;
