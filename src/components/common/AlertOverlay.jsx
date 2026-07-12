import React from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import { iconBadgeBgColor } from "../../color";

const AlertOverlay = ({
  isAlertOverlayOpen,
  icon,
  title,
  description,
  footerAction,
  body,
  setIsAlertOverlayOpen,
  showCloseButton = false,
  width = "w-[300px]",
}) => {
  const iconColorName = icon ? icon.props.className.split("-")[1] : "";
  const iconBadge = iconBadgeBgColor[iconColorName];

  return createPortal(
    <AnimatePresence>
      {isAlertOverlayOpen ? (
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          onClick={(e) => {
            e.stopPropagation();
            setIsAlertOverlayOpen(false);
          }}
          className="absolute top-0 left-0 right-0 bottom-0 z-40 flex justify-center items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative flex max-h-[90%] flex-col rounded-2xl ${width} divide-y dark:divide-slate-700 border-gray-100 border dark:border-slate-700 divide-gray-200 z-50 bg-white shadow-2xl dark:bg-slate-800`}
          >
            {showCloseButton && (
              <button
                onClick={() => setIsAlertOverlayOpen(false)}
                className="absolute right-3 top-3 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-300"
              >
                <CloseSolidIcon width={16} height={16} />
              </button>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto p-4 flex flex-col items-center text-center">
              {icon && (
                <div
                  className={`rounded-full p-3.5 mb-2 ${iconBadge?.light ?? ""} ${iconBadge?.darkMode ?? ""}`}
                >
                  {icon}
                </div>
              )}
              <h3 className="mb-1 text-sm font-semibold text-gray-900 dark:text-slate-50">
                {title}
              </h3>
              {description && (
                <p className="text-gray-500 font-light text-xs dark:text-slate-400">
                  {description}
                </p>
              )}
              {body && <div className="w-full mt-3 space-y-2">{body}</div>}
            </div>
            {footerAction}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};

export default AlertOverlay;
