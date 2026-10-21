import React from "react";

import { AnimatePresence, motion } from "framer-motion";

import StarIcon from "../../assets/icons/StarIcon";
import { useTranslation } from "../../i18n";
import useReviewPrompt from "../../hooks/useReviewPrompt";
import { getReviewUrl } from "../../store/services/reviewPromptStorage";
import useAccentClasses from "./useAccentClasses";

// The occasional "Enjoying Calendario?" card above the footer. Inline rather
// than an overlay, so it never stands between the user and their next
// meeting. When it shows is decided in utils/reviewPrompt.js.
const ReviewPromptCard = ({ ready }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { visible, rate, later, never } = useReviewPrompt(ready);

  const textButton = `rounded-md px-2 py-1 text-[11px] font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200 ${accent.focus}`;

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.section
          key="review-prompt"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          aria-label={t("reviewPromptTitle")}
          className="shrink-0 rounded-xl border border-gray-200/60 p-3 dark:border-slate-700/40 dark:bg-slate-800/50"
        >
          <div className="flex items-start gap-2">
            <StarIcon className="mt-px h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <h2 className="text-sm font-medium text-gray-900 dark:text-slate-50">
                {t("reviewPromptTitle")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                {t("reviewPromptBody")}
              </p>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-end gap-1">
            <button type="button" onClick={never} className={textButton}>
              {t("reviewPromptNever")}
            </button>
            <button type="button" onClick={later} className={textButton}>
              {t("reviewPromptLater")}
            </button>
            <a
              href={getReviewUrl()}
              target="_blank"
              rel="noreferrer"
              onClick={rate}
              className={`rounded-md px-3 py-1 text-[11px] font-semibold hover:brightness-110 ${accent.solid} ${accent.focus}`}
            >
              {t("reviewPromptRate")}
            </a>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

export default ReviewPromptCard;
