import NextChevron from "../../../../assets/icons/NextChevron";
import PlusIcon from "../../../../assets/icons/PlusIcon";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../../../i18n";
import { isAccountActive } from "../../../../store/selectors";
import AccountAvatar from "../../../common/AccountAvatar";
import useAccentClasses from "../../../common/useAccentClasses";
import useAddAccount from "../../hooks/useAddAccount";
import { PROVIDER_META } from "../../providers";

// Avatars shown before the rest collapse into a "+N" chip.
const MAX_AVATARS = 4;

// Connection summary under the provider name: how many accounts are
// connected, or that one needs signing back in, or none yet.
const ProviderStatus = ({ accounts, t }) => {
  const connectedCount = accounts.filter(isAccountActive).length;
  const needsReauthCount = accounts.filter((account) => account.status === "needsReauth").length;

  let tone = "bg-gray-300 dark:bg-slate-500";
  let label = t("statusNotConnected");
  if (needsReauthCount) {
    tone = "bg-amber-500";
    label = t("reconnectNeeded");
  } else if (connectedCount) {
    tone = "bg-emerald-500";
    label = t(connectedCount === 1 ? "accountsConnectedOne" : "accountsConnected").replace(
      "{n}",
      connectedCount,
    );
  }

  return (
    <span className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-slate-300">
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${tone}`} />
      {label}
    </span>
  );
};

// One provider on the Integrations tab: its connected accounts at a glance
// (a row of avatars) with a way to add another straight from here. The card
// itself opens the provider's page, which lists every account in full.
const ProviderCard = ({ provider, accounts, onOpen }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { addAccount, isAdding, error } = useAddAccount(provider);
  const { Icon, label, descriptionKey } = PROVIDER_META[provider];

  const visibleAccounts = accounts.slice(0, MAX_AVATARS);
  const hiddenCount = accounts.length - visibleAccounts.length;

  // The card is one big button (opens the provider page) with the add
  // buttons layered on top — nesting buttons isn't allowed, so the page
  // button fills the card behind them instead of wrapping them.
  return (
    <div className="relative rounded-xl border border-gray-200 bg-white duration-300 hover:border-gray-300 dark:border-slate-700/60 dark:bg-slate-800/50 dark:hover:border-slate-600">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t(PROVIDER_META[provider].pageTitleKey)}
        className={`absolute inset-0 rounded-xl ${accent.focus}`}
      />

      <div className="pointer-events-none relative flex gap-3 p-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <Icon width={24} height={24} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-50">{label}</h3>
              <ProviderStatus accounts={accounts} t={t} />
            </div>
            <NextChevron className="mt-1 h-2.5 w-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
          </div>
          <p className="mt-1 text-xs leading-snug text-gray-500 dark:text-slate-400">
            {t(descriptionKey)}
          </p>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center">
              {visibleAccounts.map((account, index) => (
                <AccountAvatar
                  key={account.id}
                  profile={account.profile}
                  provider={provider}
                  size="stack"
                  showBadge={false}
                  className={`rounded-full ring-2 ring-white dark:ring-slate-800 ${
                    index > 0 ? "-ml-1.5" : ""
                  } ${account.status === "needsReauth" ? "opacity-50" : ""}`}
                />
              ))}
              {hiddenCount > 0 && (
                <span className="-ml-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-[11px] font-medium text-gray-600 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-800">
                  +{hiddenCount}
                </span>
              )}
              <button
                type="button"
                onClick={addAccount}
                disabled={isAdding}
                aria-label={t(PROVIDER_META[provider].addLabelKey)}
                className={`pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 text-gray-500 duration-300 hover:border-gray-400 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200 ${
                  visibleAccounts.length ? "ml-1.5" : ""
                } ${accent.focus}`}
              >
                <PlusIcon width={12} height={12} />
              </button>
            </div>

            <button
              type="button"
              onClick={addAccount}
              disabled={isAdding}
              className={`pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
            >
              {isAdding ? (
                <SpinnerIcon width={14} height={14} />
              ) : (
                <PlusIcon width={14} height={14} />
              )}
              {isAdding ? t("connecting") : t("addAccount")}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-2 text-[11px] leading-snug text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProviderCard;
