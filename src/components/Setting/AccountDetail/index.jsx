import { useContext } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import BackButton from "../../common/BackButton";
import AccountActionsPanel from "./parts/AccountActionsPanel";
import AccountProfileHeader from "./parts/AccountProfileHeader";
import { PROVIDER_CONFIG, PROVIDER_STATE_SLICES } from "./parts/providerConfig";
import useAccountActions from "./parts/useAccountActions";

const AccountDetail = ({
  provider,
  profile,
  lastSyncedAt,
  dispatch,
  onBack,
  onClose,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  const config = PROVIDER_CONFIG[provider];

  const { isSyncing, isDisconnecting, handleSyncNow, handleDisconnect } =
    useAccountActions({ provider, config, dispatch, onBack });

  if (!profile) return null;

  const { Icon } = config;

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <BackButton onClick={onBack} />
        <h2 className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
          {t("account")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className={`p-[3px] cursor-pointer text-gray-400 dark:text-slate-400  border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <CloseSolidIcon className="w-5 h-5" />
        </button>
      </div>

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-3" tabIndex={-1}>
        <AccountProfileHeader
          profile={profile}
          Icon={Icon}
          connectedLabel={t(config.connectedLabelKey)}
        />

        <AccountActionsPanel
          provider={provider}
          config={config}
          Icon={Icon}
          lastSyncedAt={lastSyncedAt}
          isSyncing={isSyncing}
          isDisconnecting={isDisconnecting}
          handleSyncNow={handleSyncNow}
          handleDisconnect={handleDisconnect}
          accentColor={accentColor}
          t={t}
        />
      </div>
    </div>
  );
};

const mapStateToProps = (state, ownProps) => {
  const slice = state[PROVIDER_STATE_SLICES[ownProps.provider] || "user"];
  return {
    profile: slice.profile,
    lastSyncedAt: slice.lastSyncedAt,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(AccountDetail);
