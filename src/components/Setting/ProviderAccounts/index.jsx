import { useContext, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";
import { useSelector } from "react-redux";

import { AccentColorContext } from "../../../App";
import PlusIcon from "../../../assets/icons/PlusIcon";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../../i18n";
import { selectProviderAccounts } from "../../../store/selectors";
import { ACCENT_SOFT_BUTTON, accentClass } from "../../common/accentStyles";
import useAccentClasses from "../../common/useAccentClasses";
import useAddAccount from "../hooks/useAddAccount";
import useDisconnectAll from "../hooks/useDisconnectAll";
import useSyncAllAccounts from "../hooks/useSyncAllAccounts";
import DisconnectAccountAlert from "../parts/DisconnectAccountAlert";
import SettingsPageHeader from "../parts/SettingsPageHeader";
import { PROVIDER_META } from "../providers";
import AccountRow from "./parts/AccountRow";

const ErrorLine = ({ children }) =>
  children ? (
    <p role="alert" className="px-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
      {children}
    </p>
  ) : null;

// One provider's page ("Google Calendar"): the provider, its connected
// accounts in one list (each opens its own page) ending with "Add another
// account", a Sync all button, and — pinned to the bottom — Disconnect all.
const ProviderAccounts = ({ provider, onBack, onClose, onOpenAccount }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  const accounts = useSelector((state) => selectProviderAccounts(state, provider));
  const { addAccount, isAdding, error: addError } = useAddAccount(provider);
  const { syncAll, isSyncingAll, error: syncAllError } = useSyncAllAccounts(provider, accounts);
  const { disconnectAll, isDisconnectingAll, error: disconnectAllError } =
    useDisconnectAll(provider);
  const [isDisconnectAllOpen, setIsDisconnectAllOpen] = useState(false);
  const meta = PROVIDER_META[provider];
  const { Icon } = meta;
  const name = meta.nameKey ? t(meta.nameKey) : meta.label;

  return (
    <div className="flex h-full w-full flex-col">
      <SettingsPageHeader title={t(meta.pageTitleKey)} onBack={onBack} onClose={onClose} />

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-2 focus:outline-none [overflow-anchor:none]"
        tabIndex={-1}
      >
        <div className="flex items-center gap-3 px-1">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <Icon width={24} height={24} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-gray-900 dark:text-slate-50">{name}</h3>
            <p className="text-[11px] leading-snug text-gray-500 dark:text-slate-400">
              {t(meta.pageDescriptionKey)}
            </p>
          </div>
        </div>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              {t("connectedAccountsLabel")}
            </h4>
            {accounts.length > 0 && (
              <span className="min-w-[20px] rounded-full bg-gray-100 px-1.5 py-px text-center text-[10px] font-semibold text-gray-600 dark:bg-slate-700/70 dark:text-slate-300">
                {accounts.length}
              </span>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white divide-y divide-gray-100 dark:border-slate-700/60 dark:bg-slate-800/50 dark:divide-slate-700/60">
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
                  <AccountRow account={account} onOpenDetail={() => onOpenAccount(account.id)} />
                </motion.div>
              ))}
            </AnimatePresence>
            <button
              type="button"
              onClick={addAccount}
              disabled={isAdding}
              aria-label={t(meta.addLabelKey)}
              className={`flex w-full items-center gap-3 px-3 py-3 text-left duration-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-white/[0.03] ${accent.focus}`}
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 dark:border-slate-600 ${accent.text}`}
              >
                {isAdding ? <SpinnerIcon width={15} height={15} /> : <PlusIcon width={15} height={15} />}
              </span>
              <span className={`text-[13px] font-semibold ${accent.text}`}>
                {isAdding ? t("connecting") : t("addAnotherAccount")}
              </span>
            </button>
          </div>
          <ErrorLine>{addError}</ErrorLine>
        </section>

        {accounts.length > 0 && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={syncAll}
              disabled={isSyncingAll}
              className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${accentClass(ACCENT_SOFT_BUTTON, accentColor)} ${accent.focus}`}
            >
              <RefreshIcon width={14} height={14} className={isSyncingAll ? "animate-spin" : ""} />
              {isSyncingAll ? t("syncing") : t("syncAllAccounts")}
            </button>
            <ErrorLine>{syncAllError}</ErrorLine>
          </div>
        )}

        {/* One account already has Disconnect on its own page — this is for
            clearing out several at once. */}
        {accounts.length > 1 && (
          <div className="mt-auto space-y-1.5 pt-2">
            <button
              type="button"
              onClick={() => setIsDisconnectAllOpen(true)}
              disabled={isDisconnectingAll}
              className={`flex h-10 w-full items-center justify-center rounded-xl border text-[13px] font-semibold duration-300 disabled:cursor-not-allowed disabled:opacity-50 border-red-200 bg-red-50/60 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:bg-red-500/5 dark:text-red-400 dark:hover:bg-red-500/10 ${accent.focus}`}
            >
              {isDisconnectingAll ? t("disconnecting") : t("disconnectAllAccounts")}
            </button>
            <p className="px-2 text-center text-[11px] leading-snug text-gray-500 dark:text-slate-400">
              {t("disconnectAllNote").replaceAll("{provider}", meta.label)}
            </p>
            <ErrorLine>{disconnectAllError}</ErrorLine>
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
