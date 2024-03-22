import React from 'react';
import { createPortal } from 'react-dom';

import {
  AnimatePresence,
  motion,
} from 'framer-motion';

const AlertOverlay = ({
  isAlertOverlayOpen,
  icon,
  title,
  description,
  footerAction,
  body,
  setIsAlertOverlayOpen,
}) => {
  const iconBgColor = icon ? icon.props.className.split("-")[1] : "";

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
            className="rounded-lg w-72 divide-y dark:divide-slate-700 border-gray-100 border dark:border-slate-700 divide-gray-200 z-50 bg-white shadow-2xl dark:bg-slate-800"
          >
            <div className="p-4 flex flex-col items-center justify-center text-center">
              {icon && (
                <div
                  className={`mb-2 rounded-full p-1 bg-${iconBgColor}-100 dark:bg-transparent dark:mb-1`}
                >
                  {icon}
                </div>
              )}
              <h3 className={`mb-0.5 ${title.className}`}>{title.title}</h3>
              {description && (
                <p className="text-gray-500 font-light text-sm dark:text-slate-400">
                  {description}
                </p>
              )}
              {body && body}
            </div>
            {footerAction}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.querySelector(".app")
  );
};

export default AlertOverlay;
