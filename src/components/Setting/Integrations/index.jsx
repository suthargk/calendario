import { motion } from "framer-motion";
import { useSelector } from "react-redux";

import { useTranslation } from "../../../i18n";
import { SETTINGS_PROVIDERS } from "../providers";
import ProviderCard from "./parts/ProviderCard";

// The Integrations tab: every provider with its connected accounts. Any
// number of Google, Outlook and Zoom accounts can be connected; each card
// opens that provider's own page listing them in full.
const Integrations = ({ tabActive, onOpenProvider }) => {
  const { t } = useTranslation();
  const accounts = useSelector((state) => state.accounts);

  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="py-2 pt-4 space-y-3"
    >
      <div className="px-1 pb-1">
        <h2 className="text-base font-semibold text-gray-900 dark:text-slate-50">
          {t("calendarIntegrations")}
        </h2>
        <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-slate-400">
          {t("calendarIntegrationsDescription")}
        </p>
      </div>

      {SETTINGS_PROVIDERS.map((provider) => (
        <ProviderCard
          key={provider}
          provider={provider}
          accounts={accounts[provider]}
          onOpen={() => onOpenProvider(provider)}
        />
      ))}
    </motion.div>
  );
};

export default Integrations;
