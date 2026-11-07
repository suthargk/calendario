import {
  dateToGraphDue,
  getLocalTimeZone,
  graphDateTimeToIso,
  graphDueToDate,
  isoToGraphDateTime,
  toIso,
} from "./taskDates";
import { getListColor, taskKey, taskListKey } from "./taskModel";
import { graphRecurrenceToRule, ruleToGraphRecurrence } from "./taskRecurrence";

// Microsoft To Do (Microsoft Graph todoTask) ⇄ the shared task shape
// (taskModel.js). Steps are Graph's checklistItems.

// Personal Microsoft accounts use To Do on live.com, work and school ones on
// office.com.
const PERSONAL_DOMAINS = /@(outlook|hotmail|live|msn|passport)\./i;

export const toDoWebLink = (taskId, accountEmail) =>
  `https://${PERSONAL_DOMAINS.test(accountEmail || "") ? "to-do.live.com" : "to-do.office.com"}/tasks/id/${encodeURIComponent(taskId)}/details`;

const ENTITIES = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };

// To Do's notes are usually plain text, but can come back as HTML.
export const bodyToText = (body) => {
  const content = body?.content || "";
  if ((body?.contentType || "").toLowerCase() !== "html") return content.trim();
  return content
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h\d)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity])
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

export const fromMicrosoftList = (raw, { accountId }) => ({
  id: raw.id,
  provider: "microsoft",
  accountId,
  title: raw.displayName || "",
  isDefault: raw.wellknownListName === "defaultList",
  color: getListColor(taskListKey("microsoft", accountId, raw.id)),
  updatedAt: null,
});

export const fromChecklistItem = (item) => ({
  id: item.id,
  title: item.displayName || "",
  completed: !!item.isChecked,
});

export const fromMicrosoftTask = (
  raw,
  { accountId, list, accountEmail, localZone = getLocalTimeZone() },
) => ({
  id: raw.id,
  key: taskKey("microsoft", accountId, raw.id),
  provider: "microsoft",
  accountId,
  listId: list.id,
  listName: list.title,
  listColor: list.color,
  title: raw.title || "",
  notes: bodyToText(raw.body),
  dueDate: graphDueToDate(raw.dueDateTime, localZone),
  dueTime: null,
  reminder: raw.isReminderOn ? graphDateTimeToIso(raw.reminderDateTime) : null,
  important: raw.importance === "high",
  recurrence: graphRecurrenceToRule(raw.recurrence),
  subtasks: (raw.checklistItems || []).map(fromChecklistItem),
  parentId: null,
  completed: raw.status === "completed",
  completedAt: raw.status === "completed" ? graphDateTimeToIso(raw.completedDateTime) : null,
  updatedAt: toIso(raw.lastModifiedDateTime),
  createdAt: toIso(raw.createdDateTime),
  webLink: toDoWebLink(raw.id, accountEmail),
  etag: raw["@odata.etag"] || null,
  deleted: !!raw["@removed"],
});

// Fields of a (partial) task, as Graph wants them. `dueDate` is needed for a
// repeat even when only the repeat changes — To Do repeats from the due date.
const toGraphFields = (changes, { localZone, dueDate }) => {
  const fields = {};
  if ("title" in changes) fields.title = changes.title || "";
  if ("notes" in changes) fields.body = { content: changes.notes || "", contentType: "text" };
  if ("dueDate" in changes) fields.dueDateTime = dateToGraphDue(changes.dueDate, localZone);
  if ("reminder" in changes) {
    fields.isReminderOn = !!changes.reminder;
    fields.reminderDateTime = changes.reminder ? isoToGraphDateTime(changes.reminder, localZone) : null;
  }
  if ("important" in changes) fields.importance = changes.important ? "high" : "normal";
  if ("completed" in changes) fields.status = changes.completed ? "completed" : "notStarted";
  if ("recurrence" in changes) {
    fields.recurrence = ruleToGraphRecurrence(changes.recurrence, dueDate, localZone);
  }
  return fields;
};

// A new task's create body. Steps are added afterwards, one checklistItem
// each (microsoftTasksApi.js).
export const toMicrosoftTask = (task, { localZone = getLocalTimeZone() } = {}) => {
  const { title, notes, dueDate, reminder, important, completed, recurrence } = task;
  const fields = toGraphFields(
    { title, notes, dueDate, reminder, important, completed, recurrence },
    { localZone, dueDate },
  );
  if (!fields.dueDateTime) delete fields.dueDateTime;
  if (!fields.recurrence) delete fields.recurrence;
  if (!fields.reminderDateTime) delete fields.reminderDateTime;
  return fields;
};

// A patch body for the fields in `changes`. `current` is the task as it is,
// for the due date a repeat change is anchored on.
export const toMicrosoftTaskPatch = (changes, { current = {}, localZone = getLocalTimeZone() } = {}) => {
  const dueDate = "dueDate" in changes ? changes.dueDate : current.dueDate;
  const fields = toGraphFields(changes, { localZone, dueDate });
  // A new due date moves a repeat's start along with it.
  if ("dueDate" in changes && !("recurrence" in changes) && current.recurrence) {
    fields.recurrence = ruleToGraphRecurrence(current.recurrence, dueDate, localZone);
  }
  return fields;
};

export const toChecklistItem = (subtask) => ({
  displayName: subtask.title || "",
  isChecked: !!subtask.completed,
});
