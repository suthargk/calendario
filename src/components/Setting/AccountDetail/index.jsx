import { useEffect, useState } from "react";

import { useSelector } from "react-redux";

import { useTranslation } from "../../../i18n";
import { selectAccount } from "../../../store/selectors";
import useAccountActions from "../hooks/useAccountActions";
import useRelativeTimeTick from "../hooks/useRelativeTimeTick";
import DisconnectAccountAlert from "../parts/DisconnectAccountAlert";
import SettingsPageHeader from "../parts/SettingsPageHeader";
import { PROVIDER_META } from "../providers";
import AccountActionsPanel from "./parts/AccountActionsPanel";
import AccountProfileHeader from "./parts/AccountProfileHeader";

// One connected account's page: who it is, its sync status, which of its
// calendars are synced, and disconnecting it.
const AccountDetail = ({ provider, accountId, onBack, onClose }) => {
  const { t } = useTranslation();
  const account = useSelector((state) => selectAccount(state, provider, accountId));
  const actions = useAccountActions(provider, accountId);
  const [isDisconnectOpen, setIsDisconnectOpen] = useState(false);
  useRelativeTimeTick();

  const meta = PROVIDER_META[provider];

  // The account can disappear from under this page (disconnected here, or
  // its sign-in died for good) — there's nothing left to show, so go back.
  useEffect(() => {
    if (!account) onBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  if (!account) return null;

  return (
    <div className="w-full h-full flex flex-col">
      <SettingsPageHeader title={t(meta.detailTitleKey)} onBack={onBack} onClose={onClose} />

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div
        className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto pb-2 focus:outline-none [overflow-anchor:none]"
        tabIndex={-1}
      >
        <AccountProfileHeader account={account} />

        <AccountActionsPanel
          account={account}
          meta={meta}
          actions={actions}
          onRequestDisconnect={() => setIsDisconnectOpen(true)}
          t={t}
        />
      </div>

      <DisconnectAccountAlert
        isOpen={isDisconnectOpen}
        setIsOpen={setIsDisconnectOpen}
        account={account}
        isDisconnecting={actions.isDisconnecting}
        onConfirm={async () => {
          if (await actions.disconnect()) setIsDisconnectOpen(false);
        }}
      />
    </div>
  );
};

export default AccountDetail;
