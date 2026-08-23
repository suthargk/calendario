import CheckedRoundedIcon from "../../../../assets/icons/CheckedRoundedIcon";
import { getInitials } from "../../accountUtils";

const AccountProfileHeader = ({ profile, Icon, connectedLabel }) => {
  return (
    <div className="flex items-center space-x-2.5">
      <div className="relative shrink-0">
        {profile.picture ? (
          <img
            src={profile.picture}
            alt={profile.name}
            className="w-12 h-12 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-sm font-medium text-gray-600 dark:text-slate-300">
            {getInitials(profile.name)}
          </div>
        )}
        <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-slate-900 rounded-full p-[2px] shadow">
          <Icon width={14} height={14} />
        </div>
      </div>
      <div className="flex flex-col text-xs min-w-0">
        <span className="font-medium text-sm dark:text-slate-50 truncate">
          {profile.name}
        </span>
        <span className="text-gray-500 dark:text-slate-400 truncate">
          {profile.email}
        </span>
        <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
          <CheckedRoundedIcon className="w-2.5 h-2.5" />
          {connectedLabel}
        </span>
      </div>
    </div>
  );
};

export default AccountProfileHeader;
