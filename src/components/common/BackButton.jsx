import React, { useContext } from "react";

import { AccentColorContext } from "../../App";
import PrevChevron from "../../assets/icons/PrevChevron";
import { outlineColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";

// `accent` keeps the button colored in the user's accent color at rest
// (rather than only on hover) — used where the reference design shows a
// permanently accent-tinted back link (e.g. the search results page).
const BackButton = ({ onClick, disabled, className = "", accent = false }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md duration-300 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${
        accent
          ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80`
          : "text-gray-500 dark:text-slate-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
      } ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${className}`}
    >
      <PrevChevron width={9} height={9} />
      {t("back")}
    </button>
  );
};

export default BackButton;
