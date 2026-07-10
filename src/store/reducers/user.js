import { SET_LAST_SYNCED, SET_USER_AUTH, SET_USER_PROFILE } from "../actions";

const INITIAL_USER_DATA = {
  isSignedIn: false,
  access_token: null,
  profile: null,
  lastSyncedAt: null,
};

const applyUserAuth = (state, action) => {
  const { isSignedIn, access_token } = action.payload;

  return {
    ...state,
    access_token: Object.prototype.hasOwnProperty.call(
      action.payload,
      "access_token"
    )
      ? access_token
      : state.access_token,
    isSignedIn,
    profile: isSignedIn ? state.profile : null,
  };
};

const userReducer = (state = INITIAL_USER_DATA, action) => {
  switch (action.type) {
    case SET_USER_AUTH: {
      return applyUserAuth(state, action);
    }
    case SET_USER_PROFILE: {
      return { ...state, profile: action.payload };
    }
    case SET_LAST_SYNCED: {
      return { ...state, lastSyncedAt: action.payload };
    }
    default:
      return state;
  }
};

export default userReducer;
