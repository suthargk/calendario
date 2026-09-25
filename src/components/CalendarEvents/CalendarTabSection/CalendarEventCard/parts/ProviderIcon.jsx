import GoogleMeetIcon from "../../../../../assets/icons/GoogleMeetIcon";
import OutlookIcon from "../../../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../../../assets/icons/ZoomIcon";

const ProviderIcon = ({ provider, size = 14 }) => {
  if (provider === "outlook") {
    return <OutlookIcon width={size} height={size} className="shrink-0" title="Outlook" />;
  }
  if (provider === "zoom") {
    return <ZoomIcon width={size} height={size} className="shrink-0" title="Zoom" />;
  }
  return <GoogleMeetIcon width={size} height={size} className="shrink-0" title="Google Meet" />;
};

export default ProviderIcon;
