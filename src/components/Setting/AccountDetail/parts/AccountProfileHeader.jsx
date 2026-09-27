import { useTranslation } from "../../../../i18n";
import AccountAvatar from "../../../common/AccountAvatar";
import { AccountStatusPill } from "../../ProviderAccounts/parts/AccountCard";

const AccountProfileHeader = ({ account }) => {
  const { t } = useTranslation();
  const { profile, provider } = account;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-slate-700/60">
      <AccountAvatar profile={profile} provider={provider} size="lg" />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-gray-900 dark:text-slate-50">
          {profile?.name || profile?.email}
        </span>
        {profile?.email && profile.email !== profile.name && (
          <span className="truncate text-xs text-gray-500 dark:text-slate-400">
            {profile.email}
          </span>
        )}
        <span className="mt-1.5">
          <AccountStatusPill needsReauth={account.status === "needsReauth"} t={t} />
        </span>
      </div>
    </div>
  );
};

export default AccountProfileHeader;
