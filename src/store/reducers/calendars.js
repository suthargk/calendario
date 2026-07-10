import { SET_CALENDAR_LIST, SET_ENABLED_CALENDAR_IDS } from "../actions";

const INITIAL_CALENDARS = {
  list: [],
  enabledIds: [],
};

const calendarsReducer = (state = INITIAL_CALENDARS, action) => {
  switch (action.type) {
    case SET_CALENDAR_LIST: {
      return { ...state, list: action.payload };
    }
    case SET_ENABLED_CALENDAR_IDS: {
      return { ...state, enabledIds: action.payload };
    }
    default:
      return state;
  }
};

export default calendarsReducer;
