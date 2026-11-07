// How the Tasks tab sorts tasks into sections, filters and counts them.
// Pure: `today` is a "YYYY-MM-DD" date in the user's zone.

export const TASK_GROUPS = ["overdue", "today", "upcoming", "noDate", "completed"];
export const TASK_SORTS = ["due", "title", "updated"];
export const TASK_FILTERS = ["all", "google", "microsoft"];

export const getTaskGroup = (task, today) => {
  if (task.completed) return "completed";
  if (!task.dueDate) return "noDate";
  if (task.dueDate < today) return "overdue";
  if (task.dueDate === today) return "today";
  return "upcoming";
};

const byTitle = (a, b) =>
  (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" });
const byImportance = (a, b) => Number(!!b.important) - Number(!!a.important);
const byDue = (a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
const byUpdated = (a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "");
const byCompleted = (a, b) => (b.completedAt || "").localeCompare(a.completedAt || "");

const chain = (...comparers) => (a, b) => {
  for (const compare of comparers) {
    const result = compare(a, b);
    if (result) return result;
  }
  return 0;
};

const SORTERS = {
  // Soonest first; on the same day, starred ones first.
  due: chain(byDue, byImportance, byTitle),
  title: chain(byTitle, byDue),
  updated: chain(byUpdated, byTitle),
};

// The sections that have tasks in them, in order, each sorted. Completed
// tasks are always newest-completed first, whatever the sort.
export const groupTasks = (tasks, { today, sort = "due" }) => {
  const groups = Object.fromEntries(TASK_GROUPS.map((id) => [id, []]));
  tasks.forEach((task) => groups[getTaskGroup(task, today)].push(task));
  const sorter = SORTERS[sort] || SORTERS.due;

  return TASK_GROUPS.filter((id) => groups[id].length).map((id) => ({
    id,
    tasks: [...groups[id]].sort(id === "completed" ? chain(byCompleted, byTitle) : sorter),
  }));
};

const normalize = (text) => (text || "").toLocaleLowerCase();

// Every word of the query has to appear somewhere in the task: its title,
// notes, list, or a subtask.
export const matchesQuery = (task, query) => {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = normalize(
    [task.title, task.notes, task.listName, ...(task.subtasks || []).map((subtask) => subtask.title)].join(
      "\n",
    ),
  );
  return words.every((word) => haystack.includes(word));
};

export const filterTasks = (tasks, { provider = "all", query = "" } = {}) =>
  tasks.filter(
    (task) => (provider === "all" || task.provider === provider) && matchesQuery(task, query),
  );

// Open tasks per filter chip: { all, google, microsoft }.
export const countOpenTasks = (tasks) => {
  const counts = { all: 0, google: 0, microsoft: 0 };
  tasks.forEach((task) => {
    if (task.completed) return;
    counts.all += 1;
    counts[task.provider] += 1;
  });
  return counts;
};

// "1/3" for a task's subtasks, or null without any.
export const getSubtaskProgress = (task) => {
  const subtasks = task.subtasks || [];
  if (!subtasks.length) return null;
  return { done: subtasks.filter((subtask) => subtask.completed).length, total: subtasks.length };
};
