import { useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import { useTranslation } from "../../../i18n";
import SearchSourceRow from "../SearchSourceRow";
import { PROVIDER_META } from "./providerMeta";

// One account's row inside the expanded summary: provider icon, account
// email (falling back to a generic provider label if the profile fetch
// hasn't landed yet), its calendar count, a status dot, and its own chevron
// to fold away that account's calendar breakdown independently of the other
// account. Starts open — every account is expanded the moment the summary
// itself is opened, matching the reference design.
const AccountSummaryGroup = ({ provider, email, sources, focusRingClass }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(true);
  const { Icon, fallbackLabel } = PROVIDER_META[provider];
  const isLoading = sources.some((source) => source.status === "pending");
  const hasFailures =
    !isLoading && sources.some((source) => source.status === "error");

  return (
    <div>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`w-full flex items-center gap-2 px-1.5 py-1.5 rounded-lg hover:bg-gray-100/70 dark:hover:bg-slate-800/70 ${focusRingClass}`}
      >
        <Icon width={16} height={16} className="shrink-0" />
        <span className="flex-1 min-w-0 text-left">
          <span className="block text-xs font-medium text-gray-700 dark:text-white truncate">
            {email || fallbackLabel}
          </span>
          <span className="block text-[11px] text-gray-400 dark:text-slate-500">
            {sources.length}{" "}
            {sources.length === 1 ? t("calendarWord") : t("calendarsWord")}
          </span>
        </span>
        <span
          className={`shrink-0 h-1.5 w-1.5 rounded-full ${
            isLoading
              ? "bg-gray-300 dark:bg-slate-600"
              : hasFailures
                ? "bg-amber-400 dark:bg-amber-400"
                : "bg-green-400 dark:bg-green-400"
          }`}
        />
        <DownChevronIcon
          width={14}
          height={14}
          className={`shrink-0 text-gray-400 dark:text-slate-500 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-6 space-y-0.5 pb-1">
              {sources.map((source) => (
                <SearchSourceRow key={source.key} source={source} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AccountSummaryGroup;
