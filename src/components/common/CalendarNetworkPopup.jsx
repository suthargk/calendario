import React from "react";

import { AnimatePresence, motion } from "framer-motion";

import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import CloseIcon from "../../assets/icons/CloseIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import useOfflineStatus from "../../hooks/useOfflineStatus";
import { useTranslation } from "../../i18n";

const CalendarNetworkPopup = () => {
  const { t } = useTranslation();
  const [isAppOffline, isOfflineStatusPopupOpen, setIsOfflineStatusPopupOpen] =
    useOfflineStatus(false);
  return (
    <AnimatePresence>
      {isOfflineStatusPopupOpen && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ x: "-50%", y: -16, opacity: 0 }}
          animate={{ x: "-50%", y: 0, opacity: 1 }}
          exit={{ x: "-50%", y: -16, opacity: 0 }}
          transition={{
            type: "spring",
            stiffness: 320,
            damping: 26,
          }}
          className="absolute top-3 left-1/2 w-[calc(100%-24px)] max-w-[300px] z-50"
        >
          <div className="relative flex items-start gap-2.5 rounded-2xl border border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 pr-7 shadow-lg shadow-black/5 dark:shadow-black/30">
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                isAppOffline
                  ? "bg-orange-100 dark:bg-orange-500/10"
                  : "bg-green-100 dark:bg-green-500/10"
              }`}
            >
              {isAppOffline ? (
                <WarningIcon
                  className="text-orange-500 dark:text-amber-400"
                  width={14}
                  height={14}
                />
              ) : (
                <CheckedRoundedIcon
                  width={14}
                  height={14}
                  className="text-green-500 dark:text-green-400"
                />
              )}
            </div>
            <div className="min-w-0 pt-0.5">
              <h6 className="text-[13px] font-medium leading-tight text-gray-900 dark:text-slate-50">
                {isAppOffline ? t("noInternet") : t("online")}
              </h6>
              <p className="mt-0.5 text-[11px] leading-snug text-gray-500 dark:text-slate-400">
                {isAppOffline ? t("checkInternet") : t("onlineNow")}
              </p>
            </div>
            <CloseIcon
              onClick={() => setIsOfflineStatusPopupOpen(false)}
              className="absolute top-2 right-2 cursor-pointer rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              width={16}
              height={16}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CalendarNetworkPopup;
