import React, { useId, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import useAccentClasses from "../../common/useAccentClasses";

// One collapsible card on the settings page: an accent-colored icon, a title
// and one-line description, and a chevron. The header is a real <button> so
// it is Tab/Enter/Space reachable; the body is unmounted while collapsed so
// the controls inside drop out of the Tab order too.
const SettingsSection = ({
  icon: Icon,
  title,
  description,
  defaultOpen = false,
  children,
}) => {
  const accent = useAccentClasses();
  const bodyId = useId();
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="rounded-xl border border-gray-200/60 dark:border-slate-700/40 dark:bg-slate-800/50">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={bodyId}
        className={`flex w-full items-start gap-2 rounded-xl p-3 text-left ${accent.focus}`}
      >
        <Icon className={`mt-px h-5 w-5 shrink-0 ${accent.text}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-gray-900 dark:text-slate-50">
            {title}
          </span>
          <span className="block text-xs text-gray-500 dark:text-slate-400">
            {description}
          </span>
        </span>
        <DownChevronIcon
          width={16}
          height={16}
          className={`shrink-0 self-center text-gray-400 duration-200 dark:text-slate-500 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={bodyId}
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            // Clipping is needed for the height animation; the Select menus
            // and the exclude-sites modal are portalled, so it can't cut them off.
            className="overflow-hidden"
          >
            <div className="px-3 pb-1 divide-y divide-gray-200/60 dark:divide-slate-700/40 [&>*]:py-3 [&>*:first-child]:pt-0">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default SettingsSection;
