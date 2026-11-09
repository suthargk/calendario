import { useTranslation } from "../../../../i18n";
import AccountAvatar from "../../../common/AccountAvatar";
import AccountStatusPill from "../../ProviderAccounts/parts/AccountStatusPill";

// The account at the top of its page, centered: photo, name, email, and
// whether it's connected or needs signing in again.
const AccountProfileHeader = ({ account }) => {
  const { t } = useTranslation();
  const { profile, provider } = account;

  return (
    <div className="flex flex-col items-center px-2 pt-1 text-center">
      <AccountAvatar
        profile={profile}
        provider={provider}
        size="xl"
        className="rounded-full ring-2 ring-gray-200 dark:ring-slate-700"
      />
      <span className="mt-2 max-w-full truncate text-[15px] font-semibold text-gray-900 dark:text-slate-50">
        {profile?.name || profile?.email}
      </span>
      {profile?.email && profile.email !== profile.name && (
        <span className="max-w-full truncate text-xs text-gray-500 dark:text-slate-400">
          {profile.email}
        </span>
      )}
      <span className="mt-2">
        <AccountStatusPill needsReauth={account.status === "needsReauth"} t={t} />
      </span>
    </div>
  );
};

export default AccountProfileHeader;
