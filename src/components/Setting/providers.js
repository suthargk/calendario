import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import GoogleIcon from "../../assets/logo/GoogleIcon";

// Per-provider copy and icons for the account screens in Settings.
export const PROVIDER_META = {
  google: {
    Icon: GoogleIcon,
    label: "Google",
    // The Integrations tab's row name ("Google Calendar").
    nameKey: "googleCalendarName",
    descriptionKey: "googleSyncDescription",
    pageTitleKey: "googleAccounts",
    pageDescriptionKey: "googleAccountsDescription",
    addLabelKey: "addGoogleAccount",
    detailTitleKey: "googleAccount",
    disconnectLabelKey: "disconnectGoogleAccount",
    disconnectDescriptionKey: "disconnectAccountDescription",
    hasCalendars: true,
  },
  outlook: {
    Icon: OutlookIcon,
    label: "Outlook",
    nameKey: "outlookCalendarName",
    descriptionKey: "outlookSyncDescription",
    pageTitleKey: "outlookAccounts",
    pageDescriptionKey: "outlookAccountsDescription",
    addLabelKey: "addOutlookAccount",
    detailTitleKey: "outlookAccount",
    disconnectLabelKey: "disconnectOutlookAccount",
    disconnectDescriptionKey: "disconnectAccountDescription",
    hasCalendars: true,
  },
  zoom: {
    Icon: ZoomIcon,
    label: "Zoom",
    descriptionKey: "zoomSyncDescription",
    pageTitleKey: "zoomAccounts",
    pageDescriptionKey: "zoomAccountsDescription",
    addLabelKey: "addZoomAccount",
    detailTitleKey: "zoomAccount",
    disconnectLabelKey: "disconnectZoomAccount",
    disconnectDescriptionKey: "disconnectZoomDescription",
    // Zoom has no calendar list to pick from — an account only ever shows
    // its own upcoming meetings.
    hasCalendars: false,
  },
};

