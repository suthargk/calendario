// The one shape every task is shown and edited in, whichever service it came
// from. Each service has an adapter (googleTaskAdapter.js,
// microsoftTaskAdapter.js) that converts to and from it:
//
//   {
//     id, key,              // the service's id; key = "provider:accountId:id"
//     provider,             // "google" | "microsoft"
//     accountId,            // the connected account (see store/selectors/accounts.js)
//     listId, listName, listColor,   // listColor is a palette name ("emerald")
//     title, notes,
//     dueDate,              // "YYYY-MM-DD" or null — a date, never a time
//     dueTime,              // always null: neither service keeps a due time
//     reminder,             // ISO instant or null (Microsoft only)
//     important,            // Microsoft's importance "high"
//     recurrence,           // a repeat rule (taskRecurrence.js) or null
//     subtasks,             // [{ id, title, completed }] — Google subtasks / To Do steps
//     parentId,             // Google only: set on a subtask while it's still flat
//     completed, completedAt, updatedAt, createdAt,   // ISO instants (createdAt: To Do only)
//     webLink,              // opens the task in Google Tasks / To Do
//     etag,
//   }

export const TASK_PROVIDERS = ["google", "microsoft"];

// Accounts are "google" / "outlook" (store/selectors/accounts.js); their
// tasks are Google Tasks / Microsoft To Do.
export const TASK_PROVIDER_OF_ACCOUNT = { google: "google", outlook: "microsoft" };
export const ACCOUNT_PROVIDER_OF_TASK = { google: "google", microsoft: "outlook" };

export const taskKey = (provider, accountId, id) => `${provider}:${accountId}:${id}`;
export const taskListKey = (provider, accountId, listId) => `${provider}:${accountId}:${listId}`;

// Neither service gives lists a colour, so each list gets a steady one from
// the palette, picked by its id. Red is left out: it means "overdue".
export const LIST_COLORS = [
  "emerald",
  "violet",
  "orange",
  "sky",
  "pink",
  "amber",
  "teal",
  "indigo",
  "lime",
  "fuchsia",
  "cyan",
  "blue",
];

const hashString = (value) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
};

export const getListColor = (listKey) => LIST_COLORS[hashString(listKey) % LIST_COLORS.length];
