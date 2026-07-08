import { SET_USER_AUTH } from "../actions";

const INITIAL_USER_DATA = {
  isSignedIn: false,
  access_token: null,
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
  };
};

const userReducer = (state = INITIAL_USER_DATA, action) => {
  switch (action.type) {
    case SET_USER_AUTH: {
      return applyUserAuth(state, action);
    }
    default:
      return state;
  }
};

export default userReducer;
