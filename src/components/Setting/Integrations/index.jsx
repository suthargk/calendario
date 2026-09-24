import { motion } from "framer-motion";
import { connect } from "react-redux";

import GoogleIcon from "../../../assets/icons/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import PuzzleIcon from "../../../assets/icons/PuzzleIcon";
import UserIcon from "../../../assets/icons/UserIcon";
import { useTranslation } from "../../../i18n";
import Account from "../Account";
import AddAccountRow from "./parts/AddAccountRow";
import IntegrationsCard from "./parts/IntegrationsCard";
import IntegrationsList from "./parts/IntegrationsList";
import useIntegrationToggles from "./parts/useIntegrationToggles";

const Integrations = ({
  dispatch,
  isUserSignedIn,
  isOutlookSignedIn,
  isZoomSignedIn,
  tabActive,
  onOpenAccountDetail,
}) => {
  const { t } = useTranslation();

  const {
    googleError,
    outlookError,
    zoomError,
    isGoogleBusy,
    isOutlookBusy,
    isZoomBusy,
    handleGoogleToggle,
    handleOutlookToggle,
    handleZoomToggle,
  } = useIntegrationToggles(dispatch);

  // Calendar accounts that can still be added. Zoom isn't one: it has no
  // calendar, only meetings, so it stays in the Integrations list below.
  const addableProviders = [
    !isUserSignedIn && {
      id: "google",
      label: "Google",
      Icon: GoogleIcon,
      busy: isGoogleBusy,
      onConnect: () => handleGoogleToggle(true),
    },
    !isOutlookSignedIn && {
      id: "outlook",
      label: "Outlook",
      Icon: OutlookIcon,
      busy: isOutlookBusy,
      onConnect: () => handleOutlookToggle(true),
    },
  ].filter(Boolean);

  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="py-2 pt-4 space-y-3"
    >
      <IntegrationsCard
        icon={UserIcon}
        title={t("connectedAccounts")}
        description={t("connectedAccountsDescription")}
      >
        <Account tabActive={tabActive} onOpenDetail={onOpenAccountDetail} />
        <AddAccountRow providers={addableProviders} />
      </IntegrationsCard>

      <IntegrationsCard
        icon={PuzzleIcon}
        title={t("integrations")}
        description={t("integrationsDescription")}
      >
        <IntegrationsList
          isUserSignedIn={isUserSignedIn}
          isOutlookSignedIn={isOutlookSignedIn}
          isZoomSignedIn={isZoomSignedIn}
          googleError={googleError}
          outlookError={outlookError}
          zoomError={zoomError}
          isGoogleBusy={isGoogleBusy}
          isOutlookBusy={isOutlookBusy}
          isZoomBusy={isZoomBusy}
          handleGoogleToggle={handleGoogleToggle}
          handleOutlookToggle={handleOutlookToggle}
          handleZoomToggle={handleZoomToggle}
          onOpenAccountDetail={onOpenAccountDetail}
          t={t}
        />
      </IntegrationsCard>
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    isUserSignedIn: state.user.isSignedIn,
    isOutlookSignedIn: state.outlookUser.isSignedIn,
    isZoomSignedIn: state.zoomUser.isSignedIn,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};
export default connect(mapStateToProps, mapStateToDispatch)(Integrations);
