import React, { useContext, useState } from "react";
import { AccentColorContext } from "../../../App";
import MoreIcon from "../../../assets/icons/MoreIcon";
import PrevChevron from "../../../assets/icons/PrevChevron";
import TrashIcon from "../../../assets/icons/TrashIcon";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const PageHeader = ({ setIsEventDetailOverlayOpen, onDeleteEvent }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);

  return (
    <div className="relative p-2.5 border-b border-gray-200 flex items-center justify-between dark:bg-slate-800 dark:border-slate-700">
      <button
        className={`flex items-center gap-1.5 -ml-1 pl-1.5 pr-2.5 py-1 rounded-md duration-300 hover:bg-gray-100 dark:hover:bg-slate-700 ${textColor[accentColor].dark}`}
        onClick={() => setIsEventDetailOverlayOpen(false)}
      >
        <PrevChevron width={12} height={12} />
        <span className="text-sm font-medium">{t("back")}</span>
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
              <div className="absolute z-20 right-2.5 top-10 overflow-hidden shadow-xl border border-gray-200 rounded-lg bg-white p-1 text-sm dark:bg-slate-800 dark:border-slate-600">
                <button
                  onClick={() => {
                    setIsMoreOptionOpen(false);
                    onDeleteEvent();
                  }}
                  className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-md text-start text-red-600 duration-300 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 whitespace-nowrap"
                >
                  <TrashIcon width={14} height={14} />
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
