import { motion } from "framer-motion";

import AccountSummaryGroup from "./AccountSummaryGroup";
import { PROVIDER_META } from "./providerMeta";

const SWAP_TRANSITION = { duration: 0.25, ease: [0.4, 0, 0.2, 1] };

// Both views stay mounted and just fold open or shut, rather than mounting
// and unmounting through AnimatePresence: a second click mid-animation then
// reverses from wherever the heights are, instead of the returning view
// restarting from zero (and again once the other one finished leaving).
const Fold = ({ isOpen, children }) => (
  <motion.div
    initial={false}
    animate={
      isOpen ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }
    }
    transition={SWAP_TRANSITION}
    // The folded view is still in the DOM; keep it out of tab order and
    // screen readers.
    inert={isOpen ? undefined : ""}
    aria-hidden={isOpen ? undefined : true}
    className="overflow-hidden"
  >
    {children}
  </motion.div>
);

const SearchProgressSummaryBody = ({
  isLoading,
  sources,
  isExpanded,
  groups,
  focusRingClass,
}) =>
  !isLoading && sources.length > 0 ? (
    // One wrapper that stays mounted, so the card's gap above it never drops
    // out mid-toggle. The pills and the accounts list swap at the same time:
    // one folds while the other unfolds, so the card's height glides
    // straight from one to the other while the two crossfade.
    <div>
      <Fold isOpen={!isExpanded}>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* One pill per provider, with ×N once several of its
              accounts are connected. */}
          {[...new Set(groups.map((group) => group.provider))].map(
            (provider) => {
              const { Icon, fallbackLabel } = PROVIDER_META[provider];
              const accountCount = groups.filter(
                (g) => g.provider === provider,
              ).length;
              return (
                <span
                  key={provider}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-gray-600 dark:text-slate-300"
                >
                  <Icon width={11} height={11} className="shrink-0" />
                  {fallbackLabel}
                  {accountCount > 1 ? ` ×${accountCount}` : ""}
                </span>
              );
            },
          )}
        </div>
      </Fold>
      <Fold isOpen={isExpanded}>
        <div className="space-y-1">
          {groups.map((group, index) => (
            <div
              key={group.key}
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
      </Fold>
    </div>
  ) : null;

export default SearchProgressSummaryBody;
