import React from "react";

import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import StarIcon from "../../../assets/icons/StarIcon";
import { useTranslation } from "../../../i18n";
import {
  getReviewUrl,
  setReviewPromptStatus,
} from "../../../store/services/reviewPromptStorage";
import useAccentClasses from "../../common/useAccentClasses";

// Always-there way to leave a review, for anyone who waved off the card on
// the main screen. Rating from here also retires that card.
const RateCalendario = () => {
  const { t } = useTranslation();
  const accent = useAccentClasses();

  return (
    <a
      href={getReviewUrl()}
      target="_blank"
      rel="noreferrer"
      onClick={() => setReviewPromptStatus("rated")}
      className={`flex w-full items-start gap-2 rounded-xl border border-gray-200/60 p-3 hover:bg-gray-50 dark:border-slate-700/40 dark:bg-slate-800/50 dark:hover:bg-slate-800 ${accent.focus}`}
    >
      <StarIcon className="mt-px h-5 w-5 shrink-0 text-amber-400" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-gray-900 dark:text-slate-50">
          {t("rateCalendario")}
        </span>
        <span className="block text-xs text-gray-500 dark:text-slate-400">
          {t("rateCalendarioDescription")}
        </span>
      </span>
      <ExternalLinkIcon
        width={14}
        height={14}
        className="shrink-0 self-center text-gray-400 dark:text-slate-500"
      />
    </a>
  );
};

export default RateCalendario;
