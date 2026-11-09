import CheckedRoundedIcon from "../../../../assets/icons/CheckedRoundedIcon";
import WarningIcon from "../../../../assets/icons/WarningIcon";

// "Connected" in green, or "Reconnect needed" in amber once an account's
// sign-in has lapsed — shown on an account's own page.
const AccountStatusPill = ({ needsReauth, t }) =>
  needsReauth ? (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
      <WarningIcon className="h-3 w-3" />
      {t("reconnectNeeded")}
    </span>
  ) : (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
      <CheckedRoundedIcon className="h-3 w-3" />
      {t("statusConnected")}
    </span>
  );

export default AccountStatusPill;
