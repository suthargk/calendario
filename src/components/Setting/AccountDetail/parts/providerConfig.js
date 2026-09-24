import GoogleIcon from "../../../../assets/logo/GoogleIcon";
import OutlookIcon from "../../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../../assets/icons/ZoomIcon";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../../../../store/actions";
import { signOut } from "../../../../store/services/googleAuth";
import { signOut as signOutOutlook } from "../../../../store/services/outlookAuth";
import { signOut as signOutZoom } from "../../../../store/services/zoomAuth";

export const PROVIDER_CONFIG = {
  google: {
    Icon: GoogleIcon,
    titleKey: "googleAccount",
    connectedLabelKey: "connectedWithGoogle",
    disconnectLabelKey: "disconnectGoogleAccount",
    disconnectDescriptionKey: "disconnectAccountDescription",
    authAction: SET_USER_AUTH,
    signOut,
  },
  outlook: {
    Icon: OutlookIcon,
    titleKey: "outlookAccount",
    connectedLabelKey: "connectedWithOutlook",
    disconnectLabelKey: "disconnectOutlookAccount",
    disconnectDescriptionKey: "disconnectAccountDescription",
    authAction: SET_OUTLOOK_USER_AUTH,
    signOut: signOutOutlook,
  },
  zoom: {
    Icon: ZoomIcon,
    titleKey: "zoomAccount",
    connectedLabelKey: "connectedWithZoom",
    disconnectLabelKey: "disconnectZoomAccount",
    disconnectDescriptionKey: "disconnectZoomDescription",
    authAction: SET_ZOOM_USER_AUTH,
    signOut: signOutZoom,
    // Zoom has no calendar list to pick from — this account only ever
    // shows the signed-in user's own upcoming meetings.
    hasConnectedCalendars: false,
  },
};

export const PROVIDER_STATE_SLICES = {
  google: "user",
  outlook: "outlookUser",
  zoom: "zoomUser",
};
