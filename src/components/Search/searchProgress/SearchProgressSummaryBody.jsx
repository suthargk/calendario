import { AnimatePresence, motion } from "framer-motion";

import AccountSummaryGroup from "./AccountSummaryGroup";
import { PROVIDER_META } from "./providerMeta";

const SearchProgressSummaryBody = ({
  isLoading,
  sources,
  isExpanded,
  groups,
  focusRingClass,
}) => (
  <AnimatePresence initial={false} mode="wait">
    {!isLoading && sources.length > 0 && (
      isExpanded ? (
        <motion.div
          key="accounts"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="space-y-1">
            {groups.map((group, index) => (
              <div
                key={group.provider}
                className={
                  index > 0
                    ? "border-t border-gray-100 dark:border-slate-800 pt-1"
                    : undefined
                }
              >
                <AccountSummaryGroup {...group} focusRingClass={focusRingClass} />
              </div>
            ))}
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="pills"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {groups.map((group) => {
              const { Icon, fallbackLabel } = PROVIDER_META[group.provider];
              // Count of *accounts* for this provider, not calendars — this
              // app only ever signs in one Google + one Outlook account at a
              // time, so this is always 1 today. Written generically (rather
              // than hardcoded to "no count") so a future multi-account
              // signed-in list would correctly start showing "×N" once
              // there's more than one to count.
              const accountCount = groups.filter(
                (g) => g.provider === group.provider,
              ).length;
              return (
                <span
                  key={group.provider}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-gray-600 dark:text-slate-300"
                >
                  <Icon width={11} height={11} className="shrink-0" />
                  {fallbackLabel}
                  {accountCount > 1 ? ` ×${accountCount}` : ""}
                </span>
              );
            })}
          </div>
        </motion.div>
      )
    )}
  </AnimatePresence>
);

export default SearchProgressSummaryBody;
