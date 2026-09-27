import React, { useState } from "react";
import EditIcon from "../../../assets/icons/EditIcon";
import MoreIcon from "../../../assets/icons/MoreIcon";
import TrashIcon from "../../../assets/icons/TrashIcon";
import { useTranslation } from "../../../i18n";
import BackButton from "../BackButton";

const PageHeader = ({ setIsEventDetailOverlayOpen, onEditEvent, onDeleteEvent }) => {
  const { t } = useTranslation();
  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);

  return (
    <div className="relative p-2.5 border-b border-gray-200 flex items-center justify-between dark:bg-slate-800 dark:border-slate-700">
      <BackButton onClick={() => setIsEventDetailOverlayOpen(false)} />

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
                {onEditEvent && (
                  <button
                    onClick={() => {
                      setIsMoreOptionOpen(false);
                      onEditEvent();
                    }}
                    className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-md text-start text-gray-700 duration-300 hover:bg-gray-100 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <EditIcon width={14} height={14} />
                    {t("editEvent")}
                  </button>
                )}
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
