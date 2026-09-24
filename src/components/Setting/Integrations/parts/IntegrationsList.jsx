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
    <div className="space-y-3">
      <Integration
        isConnected={isUserSignedIn}
        icon={<GoogleIcon width={24} height={24} />}
        title="Google"
        disabled={isGoogleBusy}
        onConnect={() => handleGoogleToggle(true)}
        onDisconnect={() => handleGoogleToggle(false)}
        description={t("googleSyncDescription")}
      />
      {googleError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
          {googleError}
        </p>
      )}
      <Integration
        isConnected={isOutlookSignedIn}
        icon={<OutlookIcon width={24} height={24} />}
        title="Outlook"
        disabled={isOutlookBusy}
        onConnect={() => handleOutlookToggle(true)}
        onDisconnect={() => handleOutlookToggle(false)}
        description={t("outlookSyncDescription")}
      />
      {outlookError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
          {outlookError}
        </p>
      )}
      <Integration
        isConnected={isZoomSignedIn}
        icon={<ZoomIcon width={24} height={24} />}
        title="Zoom"
        disabled={isZoomBusy}
        onConnect={() => handleZoomToggle(true)}
        onDisconnect={() => handleZoomToggle(false)}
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
