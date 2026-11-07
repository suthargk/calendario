import { applyMiddleware, combineReducers, createStore } from "redux";
import calendarReducer from "./calendar";
import accountsReducer from "./accounts";
import { createLogger } from "redux-logger";
import eventsReducer from "./events";
import tasksReducer from "./tasks";
import { localEventChangeMiddleware } from "../localEventChanges";
import { getPreloadedState, persistSnapshot } from "../snapshot";

const rootReducer = combineReducers({
  calendar: calendarReducer,
  accounts: accountsReducer,
  events: eventsReducer,
  tasks: tasksReducer,
});

// redux-logger clones and diffs the full state tree synchronously on every
// single dispatch (and console-logs it) — real, measurable main-thread work
// that has no business running in the shipped extension, only during local
// development.
const middleware = [
  localEventChangeMiddleware,
  ...(import.meta.env.DEV ? [createLogger()] : []),
];

const store = createStore(rootReducer, getPreloadedState(), applyMiddleware(...middleware));
persistSnapshot(store);

export { calendarReducer };
export default store;
