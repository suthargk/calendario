import {
  SET_OUTLOOK_CALENDAR_LIST,
  SET_OUTLOOK_ENABLED_CALENDAR_IDS,
} from "../actions";

const INITIAL_OUTLOOK_CALENDARS = {
  list: [],
  enabledIds: [],
};

const outlookCalendarsReducer = (state = INITIAL_OUTLOOK_CALENDARS, action) => {
  switch (action.type) {
    case SET_OUTLOOK_CALENDAR_LIST: {
      return { ...state, list: action.payload };
    }
    case SET_OUTLOOK_ENABLED_CALENDAR_IDS: {
      return { ...state, enabledIds: action.payload };
    }
    default:
      return state;
  }
};

export default outlookCalendarsReducer;
