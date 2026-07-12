import React, { useContext, useState } from "react";
import { AccentColorContext } from "../../../App";
import MoreIcon from "../../../assets/icons/MoreIcon";
import PrevChevron from "../../../assets/icons/PrevChevron";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const PageHeader = ({ setIsEventDetailOverlayOpen, onDeleteEvent }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);

  return (
    <div className="relative p-2.5 border-b border-gray-200 flex items-center justify-between dark:bg-slate-800 dark:border-slate-700">
      <button
        className={`flex items-center gap-1 ${textColor[accentColor].dark}`}
        onClick={() => setIsEventDetailOverlayOpen(false)}
      >
        <PrevChevron width={14} height={14} />
        <span className="text-sm">{t("calendar")}</span>
      </button>

      {onDeleteEvent && (
        <div>
          <button
            onClick={() => setIsMoreOptionOpen(!isMoreOptionOpen)}
            className={`p-1 rounded-full text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700 ${
              isMoreOptionOpen ? "bg-gray-100 dark:bg-slate-700" : ""
            }`}
          >
            <MoreIcon width={18} height={18} />
          </button>

          {isMoreOptionOpen && (
            <>
              <div
                onClick={() => setIsMoreOptionOpen(false)}
                className="fixed inset-0 z-10"
              />
              <div className="absolute z-20 right-2.5 top-10 overflow-hidden shadow-xl border border-gray-200 rounded-lg bg-white text-sm dark:bg-slate-800 dark:border-slate-600">
                <button
                  onClick={() => {
                    setIsMoreOptionOpen(false);
                    onDeleteEvent();
                  }}
                  className="px-3 py-1.5 text-start text-red-600 hover:bg-slate-100 dark:text-red-400 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  {t("deleteEvent")}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
