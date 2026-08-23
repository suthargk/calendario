import { motion } from "framer-motion";
import { connect } from "react-redux";

import { useTranslation } from "../../../i18n";
import Account from "../Account";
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

  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="p-2 pt-4 space-y-3"
    >
      <Account tabActive={tabActive} onOpenDetail={onOpenAccountDetail} />

      <div>
        <h2 className="text-sm dark:text-slate-50">{t("integrations")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("integrationsDescription")}
        </p>
      </div>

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
        t={t}
      />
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
