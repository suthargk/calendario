import GoogleIcon from "../../../../assets/icons/GoogleIcon";
import OutlookIcon from "../../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../../assets/icons/ZoomIcon";
import Integration from "../Integration";

const IntegrationsList = ({
  isUserSignedIn,
  isOutlookSignedIn,
  isZoomSignedIn,
  googleError,
  outlookError,
  zoomError,
  isGoogleBusy,
  isOutlookBusy,
  isZoomBusy,
  handleGoogleToggle,
  handleOutlookToggle,
  handleZoomToggle,
  t,
}) => {
  return (
    <div className="space-y-2">
      <Integration
        key={`google-${isUserSignedIn}`}
        initialValue={isUserSignedIn}
        icon={<GoogleIcon width={24} height={24} />}
        title="Google"
        id="google"
        disabled={isGoogleBusy}
        handleSwitch={handleGoogleToggle}
        description={t("googleSyncDescription")}
      />
      {googleError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
          {googleError}
        </p>
      )}
      <Integration
        key={`outlook-${isOutlookSignedIn}`}
        initialValue={isOutlookSignedIn}
        icon={<OutlookIcon width={24} height={24} />}
        title="Outlook"
        id="outlook"
        disabled={isOutlookBusy}
        handleSwitch={handleOutlookToggle}
        description={t("outlookSyncDescription")}
      />
      {outlookError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
          {outlookError}
        </p>
      )}
      <Integration
        key={`zoom-${isZoomSignedIn}`}
        initialValue={isZoomSignedIn}
        icon={<ZoomIcon width={24} height={24} />}
        title="Zoom"
        id="zoom"
        disabled={isZoomBusy}
        handleSwitch={handleZoomToggle}
        description={t("zoomSyncDescription")}
      />
      {zoomError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
          {zoomError}
        </p>
      )}
    </div>
  );
};

export default IntegrationsList;
