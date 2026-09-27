import { useSelector } from "react-redux";

import GoogleIcon from "../../../../../assets/icons/GoogleIcon";
import OutlookIcon from "../../../../../assets/icons/OutlookIcon";
import useCalendarInfo, {
  getCalendarDisplayName,
} from "../../../../../hooks/useCalendarInfo";
import { selectAccount } from "../../../../../store/selectors";
import { getColorNameKey } from "../../../../../utils/colorName";

const ACCESS_ROLE_LABEL_KEYS = {
  owner: "roleOwner",
  writer: "roleEditor",
  reader: "roleViewer",
  freeBusyReader: "roleFreeBusy",
};

export default function useCalendarInfoDetails(event, t) {
  const provider = event.provider === "outlook" ? "outlook" : "google";
  // Passing "zoom" straight through when that's the real provider (rather
  // than collapsing it into the "google" default above) keeps useCalendarInfo
  // from misattributing a Zoom meeting to whichever calendar happens to be
  // the signed-in Google account's primary one.
  const calendar = useCalendarInfo(
    event.calendarId,
    event.provider === "zoom" ? "zoom" : provider,
    event.accountId,
  );
  // The connected account this event came from — with several accounts of
  // one provider, the event's own account, not just "the Google account".
  const accountEmail = useSelector(
    (state) => selectAccount(state, provider, event.accountId)?.profile?.email,
  );
  const accountName = useSelector(
    (state) => selectAccount(state, provider, event.accountId)?.profile?.name,
  );

  // Zoom meetings have no calendar of their own to describe here (no
  // calendar list, no access role, no owner) — this panel only makes sense
  // for the two real calendar providers, and useCalendarInfo always returns
  // null for "zoom" (see its comment), so this also covers that case.
  if (event.provider === "zoom" || !calendar) return null;

  const calendarName = getCalendarDisplayName(calendar, t);
  const providerShortLabel = provider === "outlook" ? "Outlook" : "Google";
  const providerFullLabel =
    provider === "outlook" ? "Outlook Calendar" : "Google Calendar";
  const ProviderIcon = provider === "outlook" ? OutlookIcon : GoogleIcon;
  const calendarColor = calendar.backgroundColor || "#4285F4";
  const colorNameKey = getColorNameKey(calendarColor);
  // Google's calendarList has no owner field: the signed-in account is the
  // owner exactly when its accessRole says so. Outlook calendars carry
  // Graph's own `owner` (kept as `ownerName` by the normalizer).
  const ownerName =
    calendar.ownerName ||
    (calendar.accessRole === "owner" ? accountName : "") ||
    "";
  const roleLabelKey = ACCESS_ROLE_LABEL_KEYS[calendar.accessRole];
  const openEventLink =
    event.htmlLink ||
    (provider === "outlook"
      ? "https://outlook.live.com/calendar"
      : "https://calendar.google.com");

  return {
    provider,
    calendarName,
    providerShortLabel,
    providerFullLabel,
    ProviderIcon,
    calendarColor,
    colorNameKey,
    ownerName,
    roleLabelKey,
    openEventLink,
    accountEmail,
  };
}
