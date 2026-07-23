import {
  SET_ZOOM_LAST_SYNCED,
  SET_ZOOM_USER_AUTH,
  SET_ZOOM_USER_PROFILE,
} from "../actions";

const INITIAL_ZOOM_USER_DATA = {
  isSignedIn: false,
  access_token: null,
  profile: null,
  lastSyncedAt: null,
};

const applyZoomUserAuth = (state, action) => {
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

const zoomUserReducer = (state = INITIAL_ZOOM_USER_DATA, action) => {
  switch (action.type) {
    case SET_ZOOM_USER_AUTH: {
      return applyZoomUserAuth(state, action);
    }
    case SET_ZOOM_USER_PROFILE: {
      return { ...state, profile: action.payload };
    }
    case SET_ZOOM_LAST_SYNCED: {
      return { ...state, lastSyncedAt: action.payload };
    }
    default:
      return state;
  }
};

export default zoomUserReducer;
