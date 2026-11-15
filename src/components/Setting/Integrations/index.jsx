import { motion } from "framer-motion";
import { useSelector } from "react-redux";

import ShieldIcon from "../../../assets/icons/ShieldIcon";
import { useTranslation } from "../../../i18n";
import AiAssistantCard from "./parts/AiAssistantCard";
import ProviderRow from "./parts/ProviderRow";

// The Integrations tab, grouped by what a provider brings: calendars (Google,
// Outlook) and video conferencing (Zoom). Any number of accounts can be
// connected per provider; each row opens that provider's own page.
const GROUPS = [
  {
    id: "calendars",
    titleKey: "integrationsCalendarsTitle",
    descriptionKey: "integrationsCalendarsDescription",
    providers: ["google", "outlook"],
  },
  {
    id: "video",
    titleKey: "integrationsVideoTitle",
    descriptionKey: "integrationsVideoDescription",
    providers: ["zoom"],
  },
];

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
      // Fills the settings scroll area so the privacy note can sit at the
      // bottom; on a short window it simply follows the providers.
      className="pt-4 flex flex-col gap-5 min-h-full"
    >
      {GROUPS.map((group) => (
        <section key={group.id}>
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
            {t(group.titleKey)}
          </h2>
          <p className="px-1 mt-0.5 mb-2 text-[11px] leading-snug text-gray-500 dark:text-slate-400">
            {t(group.descriptionKey)}
          </p>
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white divide-y divide-gray-100 dark:border-slate-700/60 dark:bg-slate-800/50 dark:divide-slate-700/60">
            {group.providers.map((provider) => (
              <ProviderRow
                key={provider}
                provider={provider}
                accounts={accounts[provider]}
                onOpen={() => onOpenProvider(provider)}
              />
            ))}
          </div>
        </section>
      ))}

      <AiAssistantCard />

      {/* Calendario has no server of its own: events go straight between
          the browser and each provider's API (see store/services). */}
      <div className="mt-auto flex gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-500/5">
        <ShieldIcon width={15} height={15} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" />
        <p className="text-[11px] leading-snug text-gray-600 dark:text-slate-300">
          <span className="font-semibold text-gray-900 dark:text-slate-50">{t("privacyNoteTitle")}</span>{" "}
          {t("privacyNoteBody")}
        </p>
      </div>
    </motion.div>
  );
};

export default Integrations;
