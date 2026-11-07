export const PREV_MONTH = "PREV_MONTH";
export const NEXT_MONTH = "NEXT_MONTH";
export const RESET_CURRENT_TIME = "RESET_CURRENT_TIME";
export const USER_SELECTED_DATE = "USER_SELECTED_DATE";
export const SET_CALENDAR_DATE = "SET_CALENDAR_DATE";
export const ADD_EVENTS = "ADD_EVENTS";
export const ADD_HOLIDAYS = "ADD_HOLIDAYS";
export const SEARCH_VALUE = "SEARCH_VALUE";
export const UPDATE_EVENT = "UPDATE_EVENT";

// Connected accounts (see reducers/accounts.js). Every payload names the
// account it applies to as { provider, id }.
export const UPSERT_ACCOUNT = "UPSERT_ACCOUNT";
export const REMOVE_ACCOUNT = "REMOVE_ACCOUNT";
export const SET_ACCOUNT_TOKEN = "SET_ACCOUNT_TOKEN";
export const SET_ACCOUNT_PROFILE = "SET_ACCOUNT_PROFILE";
export const SET_ACCOUNT_LAST_SYNCED = "SET_ACCOUNT_LAST_SYNCED";
export const SET_ACCOUNT_CALENDARS = "SET_ACCOUNT_CALENDARS";
export const SET_ACCOUNT_ENABLED_CALENDAR_IDS = "SET_ACCOUNT_ENABLED_CALENDAR_IDS";

// Tasks (see reducers/tasks.js). Payloads name the account as { provider, id }
// with the account's provider ("google" / "outlook").
export const SET_TASKS_ACCESS = "SET_TASKS_ACCESS";
export const SET_ACCOUNT_TASKS = "SET_ACCOUNT_TASKS";
export const REMOVE_ACCOUNT_TASKS = "REMOVE_ACCOUNT_TASKS";
export const SET_TASKS_SYNC = "SET_TASKS_SYNC";
export const TASKS_HYDRATED = "TASKS_HYDRATED";
