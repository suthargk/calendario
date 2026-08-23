import { SET_ZOOM_USER_PROFILE } from "../actions";
import store from "../reducers";
import { getUserInfo } from "./zoomAuth";
import { setStorageValue } from "./storage";
import { ZOOM_USER_ID_KEY } from "./zoomHelpers";

export const fetchZoomUserProfile = async (accessToken) => {
  try {
    const info = await getUserInfo(accessToken);
    store.dispatch({
      type: SET_ZOOM_USER_PROFILE,
      payload: {
        id: info.id,
        name: info.name,
        email: info.email,
        picture: info.picture,
      },
    });
    // Mirrored into chrome.storage so background.js's badge fetch — which
    // has no Redux store of its own — can use the real user id too, instead
    // of the `me` convenience value.
    if (info.id) await setStorageValue(ZOOM_USER_ID_KEY, info.id);
  } catch (error) {
    console.log("Unable to fetch Zoom user profile:", error);
  }
};
