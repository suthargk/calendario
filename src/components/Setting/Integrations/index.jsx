import React from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import GoogleIcon from "../../../assets/icons/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import { useTranslation } from "../../../i18n";
import { SET_USER_AUTH } from "../../../store/actions";
import { signOut } from "../../../store/services/googleAuth";
import Account from "../Account";
import Integration from "./Integration";

const Integrations = ({
  dispatch,
  isUserSignedIn,
  tabActive,
  setIsAppLoading,
  onOpenAccountDetail,
}) => {
  const { t } = useTranslation();
  const handleGoogleLogout = async () => {
    setIsAppLoading(true);

    try {
      await signOut();

      dispatch({
        type: SET_USER_AUTH,
        payload: {
          isSignedIn: false,
          access_token: null,
        },
      });
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      setIsAppLoading(false);
    }
  };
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

      <div className="space-y-2">
        <Integration
          initialValue={isUserSignedIn}
          icon={<GoogleIcon width={24} height={24} />}
          title="Google"
          id="google"
          handleSwitch={handleGoogleLogout}
          description={t("googleSyncDescription")}
        />
        <Integration
          initialValue={false}
          className="opacity-60 cursor-not-allowed"
          icon={<OutlookIcon width={24} height={24} />}
          title="Outlook"
          id="outlook"
          description={t("outlookSyncDescription")}
          disabled
        />
      </div>
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    isUserSignedIn: state.user.isSignedIn,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};
export default connect(mapStateToProps, mapStateToDispatch)(Integrations);
