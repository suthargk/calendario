import { useState } from "react";

import { AnimatePresence, motion } from "framer-motion";
import { useSelector } from "react-redux";

import PlusIcon from "../../../assets/icons/PlusIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../../i18n";
import { selectProviderAccounts } from "../../../store/selectors";
import useAccentClasses from "../../common/useAccentClasses";
import useAddAccount from "../hooks/useAddAccount";
import useDisconnectAll from "../hooks/useDisconnectAll";
import DisconnectAccountAlert from "../parts/DisconnectAccountAlert";
import SettingsPageHeader from "../parts/SettingsPageHeader";
import { PROVIDER_META } from "../providers";
import AccountCard from "./parts/AccountCard";

// One provider's page ("Google Accounts"): how many accounts are connected,
// a button to connect one more, then every account as a card.
const ProviderAccounts = ({ provider, onBack, onClose, onOpenAccount }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const accounts = useSelector((state) => selectProviderAccounts(state, provider));
  const { addAccount, isAdding, error } = useAddAccount(provider);
  const { disconnectAll, isDisconnectingAll, error: disconnectAllError } =
    useDisconnectAll(provider);
  const [isDisconnectAllOpen, setIsDisconnectAllOpen] = useState(false);
  const meta = PROVIDER_META[provider];
  const { Icon } = meta;

  // Compact, in the Integrations card's style: on the "N accounts connected"
  // heading's line, or inside the empty state when there are none yet. The
  // page is already about this provider, so the short label is enough (the
  // full one stays as the accessible name).
  const addButton = (
    <button
      type="button"
      onClick={addAccount}
      disabled={isAdding}
      aria-label={isAdding ? undefined : t(meta.addLabelKey)}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
    >
      {isAdding ? <SpinnerIcon width={12} height={12} /> : <PlusIcon width={12} height={12} />}
      {isAdding ? t("connecting") : t("addAccount")}
    </button>
  );
  const addError = error && (
    <p role="alert" className="px-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
      {error}
    </p>
  );

  return (
    <div className="flex h-full w-full flex-col">
      <SettingsPageHeader title={t(meta.pageTitleKey)} onBack={onBack} onClose={onClose} />

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div
        className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-4 focus:outline-none [overflow-anchor:none]"
        tabIndex={-1}
      >
        <div className="flex items-center gap-3 rounded-xl border border-gray-200/60 p-3 dark:border-slate-700/40 dark:bg-slate-800/50">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <Icon width={26} height={26} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-50">{meta.label}</h3>
            <p className="text-xs leading-snug text-gray-500 dark:text-slate-400">
              {t(meta.pageDescriptionKey)}
            </p>
          </div>
        </div>

        {accounts.length > 0 && (
          <div className="space-y-1.5 px-1 pt-1">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-slate-50">
                  {t(accounts.length === 1 ? "accountsConnectedOne" : "accountsConnected").replace(
                    "{n}",
                    accounts.length,
                  )}
                </h3>
                {addButton}
              </div>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
                {t("manageAccountsDescription")}
              </p>
            </div>
            {addError}
          </div>
        )}

        {accounts.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center dark:border-slate-600">
            <Icon width={28} height={28} className="opacity-60" />
            <p className="mt-2 text-sm font-medium text-gray-800 dark:text-slate-100">
              {t("noAccountsConnected")}
            </p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
              {t("noAccountsConnectedDescription")}
            </p>
            <div className="mt-3">{addButton}</div>
            {addError && <div className="mt-2">{addError}</div>}
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {accounts.map((account) => (
                <motion.div
                  key={account.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <AccountCard
                    account={account}
                    onOpenDetail={() => onOpenAccount(account.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* One account already has Disconnect on its own page — this is for
            clearing out several at once. */}
        {accounts.length > 1 && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setIsDisconnectAllOpen(true)}
              disabled={isDisconnectingAll}
              className={`flex w-full items-center gap-2.5 rounded-xl border border-red-200 bg-red-50/60 p-2.5 text-left duration-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/40 dark:bg-red-500/5 dark:hover:bg-red-500/10 ${accent.focus}`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                <Icon width={20} height={20} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-red-600 dark:text-red-400">
                  {isDisconnectingAll ? t("disconnecting") : t("disconnectAllAccounts")}
                </p>
                <p className="text-xs text-red-500 dark:text-red-400/80">
                  {t("disconnectAllAccountsDescription").replace("{provider}", meta.label)}
                </p>
              </div>
            </button>
            {disconnectAllError && (
              <p role="alert" className="px-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
                {disconnectAllError}
              </p>
            )}
          </div>
        )}
      </div>

      <DisconnectAccountAlert
        isOpen={isDisconnectAllOpen}
        setIsOpen={setIsDisconnectAllOpen}
        isDisconnecting={isDisconnectingAll}
        title={t("disconnectAllTitle").replace("{provider}", meta.label)}
        description={t("disconnectAllConfirm")
          .replace("{n}", accounts.length)
          .replace("{provider}", meta.label)}
        onConfirm={async () => {
          await disconnectAll();
          setIsDisconnectAllOpen(false);
        }}
      />
    </div>
  );
};

export default ProviderAccounts;
