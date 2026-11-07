import dayjs from "dayjs";

// "Today", "Tomorrow", or "Fri, Oct 9" (with the year when it isn't this
// year's) for a task's due date. `today` is "YYYY-MM-DD".
export const formatTaskDue = (dueDate, today, language, t) => {
  if (!dueDate) return null;
  if (dueDate === today) return t("today");
  if (dueDate === dayjs(today).add(1, "day").format("YYYY-MM-DD")) return t("tomorrow");
  const date = dayjs(dueDate);
  return new Intl.DateTimeFormat(language, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.year() !== dayjs(today).year() && { year: "numeric" }),
  }).format(date.toDate());
};

// Fills {placeholders} in a translated string.
export const fillText = (template, values) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
    template,
  );

// "Google Tasks", "To Do", or both, for whichever services are connected.
export const servicesLabel = (providers, t) => {
  const hasGoogle = providers.includes("google");
  const hasMicrosoft = providers.includes("microsoft");
  if (hasGoogle && hasMicrosoft) return t("tasksServicesBoth");
  return t(hasGoogle ? "googleTasks" : "microsoftToDo");
};
