import React, { useContext } from "react";
import { AccentColorContext } from "../../../App";
import PrevChevron from "../../../assets/icons/PrevChevron";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const PageHeader = ({ setIsEventDetailOverlayOpen }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="p-2.5 border-b border-gray-200 flex items-center dark:bg-slate-800 dark:border-gray-700">
      <button
        className={`flex items-center gap-1 ${textColor[accentColor].dark}`}
        onClick={() => setIsEventDetailOverlayOpen(false)}
      >
        <PrevChevron width={14} height={14} />
        <span className="text-sm">{t("calendar")}</span>
      </button>
      <div className=""></div>
    </div>
  );
};

export default PageHeader;
