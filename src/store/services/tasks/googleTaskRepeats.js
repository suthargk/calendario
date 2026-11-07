import { createGoogleTask } from "./googleTasksApi";
import { getRepeatRules, planNextOccurrence, recordSpawn, saveRepeatRules } from "./taskRepeatRules";

// Carries out Calendario's own repeats for Google tasks (see
// taskRepeatRules.js for how the rules are kept).

// An open task already there for the planned date (added by another browser,
// or by hand) — taken as the next one rather than adding a duplicate.
const findExisting = (plan, tasks) =>
  tasks.find(
    (task) =>
      !task.completed && task.dueDate === plan.dueDate && task.title.trim() === plan.title.trim(),
  );

// Adds the next task for every completed, repeating task among `tasks` (one
// Google list's, nested). Resolves the tasks it created, flat (each followed
// by its subtasks). A failure leaves that task to be tried again next sync.
export const spawnNextGoogleTasks = async (accountId, list, tasks) => {
  let rules = await getRepeatRules();
  const created = [];

  for (const task of tasks) {
    const plan = planNextOccurrence(task, rules[task.key]);
    if (!plan) continue;
    const existing = findExisting(plan, tasks);
    try {
      let next = existing;
      if (!next) {
        // eslint-disable-next-line no-await-in-loop
        const flat = await createGoogleTask(accountId, list, plan);
        created.push(...flat);
        [next] = flat;
      }
      rules = recordSpawn(rules, task.key, next.key);
    } catch (error) {
      console.log("Unable to add the next repeating task:", error);
    }
  }

  if (created.length || tasks.some((task) => rules[task.key]?.spawnedTaskId)) {
    await saveRepeatRules(rules);
  }
  return created;
};
