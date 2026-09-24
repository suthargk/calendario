import CheckedRoundedIcon from "../../../../assets/icons/CheckedRoundedIcon";
import { getInitials } from "../../accountUtils";

const AccountProfileHeader = ({ profile, Icon, connectedLabel }) => {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-slate-700/60">
      <div className="relative shrink-0">
        {profile.picture ? (
          <img
            src={profile.picture}
            alt={profile.name}
            className="h-12 w-12 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-base font-medium text-gray-600 dark:bg-slate-700 dark:text-slate-300">
            {getInitials(profile.name)}
          </div>
        )}
        <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-[2px] shadow dark:bg-slate-900">
          <Icon width={14} height={14} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-gray-900 dark:text-slate-50">
          {profile.name}
        </span>
        <span className="truncate text-xs text-gray-500 dark:text-slate-400">
          {profile.email}
        </span>
        <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
          <CheckedRoundedIcon className="h-3 w-3" />
          {connectedLabel}
        </span>
      </div>
    </div>
  );
};

export default AccountProfileHeader;
