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

const logger = createLogger();

const store = createStore(rootReducer, undefined, applyMiddleware(logger));

export { calendarReducer, userReducer };
export default store;
