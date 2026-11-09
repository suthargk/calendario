import { useContext } from "react";

import { AccentColorContext } from "../../../../App";
import NextChevron from "../../../../assets/icons/NextChevron";
import PlusIcon from "../../../../assets/icons/PlusIcon";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../../../i18n";
import { isAccountActive } from "../../../../store/selectors";
import { ACCENT_SOFT_BUTTON, accentClass } from "../../../common/accentStyles";
import AccountAvatar from "../../../common/AccountAvatar";
import useAccentClasses from "../../../common/useAccentClasses";
import useAddAccount from "../../hooks/useAddAccount";
import { PROVIDER_META } from "../../providers";

// Avatars shown before the rest collapse into a "+N" chip.
const MAX_AVATARS = 3;

// "2 accounts connected" with a green dot, "Reconnect needed" with an amber
// one, or a plain "Not connected".
const ProviderStatus = ({ accounts, t }) => {
  const connectedCount = accounts.filter(isAccountActive).length;
  const needsReauth = accounts.some((account) => account.status === "needsReauth");

  if (!needsReauth && !connectedCount) {
    return <span className="text-[11px] text-gray-500 dark:text-slate-400">{t("statusNotConnected")}</span>;
  }
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-slate-300">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${needsReauth ? "bg-amber-500" : "bg-emerald-500"}`}
      />
      {needsReauth
        ? t("reconnectNeeded")
        : t(connectedCount === 1 ? "accountsConnectedOne" : "accountsConnected").replace("{n}", connectedCount)}
    </span>
  );
};

// One provider on the Integrations tab. Connected: its accounts' avatars and
// a chevron, the row opening the provider's page (every account in full,
// adding another, disconnecting). Not connected: a Connect button that
// starts sign-in straight from here.
const ProviderRow = ({ provider, accounts, onOpen }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  const { addAccount, isAdding, error } = useAddAccount(provider);
  const { Icon, label, nameKey, pageTitleKey } = PROVIDER_META[provider];
  const isConnected = accounts.length > 0;

  const visibleAccounts = accounts.slice(0, MAX_AVATARS);
  const hiddenCount = accounts.length - visibleAccounts.length;

  // The row is one big button (opens the provider page) with Connect
  // layered on top — nesting buttons isn't allowed, so the page button
  // fills the row behind it instead of wrapping it.
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t(pageTitleKey)}
        className={`absolute inset-0 hover:bg-gray-50 dark:hover:bg-white/[0.03] ${accent.focus}`}
      />
      <div className="pointer-events-none relative flex items-center gap-3 px-3 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <Icon width={20} height={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-gray-900 dark:text-slate-50">
            {nameKey ? t(nameKey) : label}
          </span>
          <ProviderStatus accounts={accounts} t={t} />
        </span>

        {isConnected ? (
          <span className="flex shrink-0 items-center gap-2">
            <span className="flex items-center">
              {visibleAccounts.map((account, index) => (
                <AccountAvatar
                  key={account.id}
                  profile={account.profile}
                  provider={provider}
                  size="stack"
                  showBadge={false}
                  className={`rounded-full ring-2 ring-white dark:ring-slate-900 ${index > 0 ? "-ml-1.5" : ""} ${
                    account.status === "needsReauth" ? "opacity-50" : ""
                  }`}
                />
              ))}
              {hiddenCount > 0 && (
                <span className="-ml-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-[11px] font-medium text-gray-600 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900">
                  +{hiddenCount}
                </span>
              )}
            </span>
            <NextChevron className="h-2.5 w-2.5 text-gray-400 dark:text-slate-500" />
          </span>
        ) : (
          <button
            type="button"
            onClick={addAccount}
            disabled={isAdding}
            className={`pointer-events-auto flex h-7 shrink-0 items-center gap-1 rounded-lg border pl-2 pr-2.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${accentClass(ACCENT_SOFT_BUTTON, accentColor)} ${accent.focus}`}
          >
            {isAdding ? <SpinnerIcon width={12} height={12} /> : <PlusIcon width={12} height={12} />}
            {isAdding ? t("connecting") : t("connectProvider")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="relative px-3 pb-2.5 -mt-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default ProviderRow;
