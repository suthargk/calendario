import { applyMiddleware, combineReducers, createStore } from "redux";
import calendarReducer from "./calendar";
import calendarsReducer from "./calendars";
import userReducer from "./user";
import outlookUserReducer from "./outlookUser";
import outlookCalendarsReducer from "./outlookCalendars";
import zoomUserReducer from "./zoomUser";
import { createLogger } from "redux-logger";
import eventsReducer from "./events";

const rootReducer = combineReducers({
  calendar: calendarReducer,
  calendars: calendarsReducer,
  user: userReducer,
  outlookUser: outlookUserReducer,
  outlookCalendars: outlookCalendarsReducer,
  zoomUser: zoomUserReducer,
  events: eventsReducer,
});

// redux-logger clones and diffs the full state tree synchronously on every
// single dispatch (and console-logs it) — real, measurable main-thread work
// that has no business running in the shipped extension, only during local
// development.
const middleware = import.meta.env.DEV ? [createLogger()] : [];

const store = createStore(rootReducer, undefined, applyMiddleware(...middleware));

export { calendarReducer, userReducer };
export default store;
