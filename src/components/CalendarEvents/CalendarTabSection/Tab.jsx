import React, { useContext } from 'react';

import { motion } from 'framer-motion';

import { AccentColorContext } from '../../../App';
import { textColor } from '../../../color';

const Tab = ({
  icon,
  label,
  id,
  active,
  handleTab,
  tabActive,
  underLineColor,
  layoutId = "event_tabs",
  className,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      id={label}
      onClick={(e) => {
        handleTab(label);
      }}
      style={{
        WebkitTapHighlightColor: "transparent",
      }}
      className={`relative flex items-center w-full justify-center focus:outline-2 focus:outline-blue-500 ${
        tabActive === label
          ? "text-gray-900 dark:text-slate-50"
          : "text-gray-500 dark:text-slate-400"
      } ${className}`}
    >
      {tabActive === label && (
        <motion.div
          layoutId={layoutId}
          className={`absolute h-full w-full inset-0 bg-white dark:bg-slate-900 shadow rounded-md`}
        />
      )}
      <span className="z-10 w-max text-sm flex items-center">
        {icon && (
          <div
            className={`${
              tabActive === label ? textColor[accentColor].dark : ""
            } mr-1.5`}
          >
            {icon}
          </div>
        )}
        {label}
      </span>
    </button>
  );
};

export default Tab;
