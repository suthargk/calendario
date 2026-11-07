import React, { useContext } from 'react';

import { motion } from 'framer-motion';

import { AccentColorContext } from '../../../App';
import { bgColor, outlineColor, textColor } from '../../../color';

const Tab = ({
  icon,
  label,
  value,
  id,
  active,
  handleTab,
  tabActive,
  underLineColor,
  layoutId = "event_tabs",
  className,
  // A tab that's shown but can't be chosen yet (e.g. Task in Create Event).
  disabled = false,
  title,
  // A count shown after the label (open tasks on the Tasks tab), and what a
  // screen reader hears for it.
  badge,
  badgeLabel,
}) => {
  const { accentColor } = useContext(AccentColorContext);
  const tabValue = value || label;

  return (
    <button
      id={tabValue}
      disabled={disabled}
      title={title}
      onClick={(e) => {
        handleTab(tabValue);
      }}
      style={{
        WebkitTapHighlightColor: "transparent",
      }}
      className={`relative flex items-center w-full justify-center ${
        disabled ? "cursor-not-allowed opacity-50" : ""
      } focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
        tabActive === tabValue
          ? "text-gray-900 dark:text-slate-50"
          : "text-gray-500 dark:text-slate-400"
      } ${className}`}
    >
      {tabActive === tabValue && (
        <motion.div
          layoutId={layoutId}
          className={`absolute h-full w-full inset-0 bg-white dark:bg-slate-900 shadow rounded-md`}
        />
      )}
      <span className="z-10 w-max text-sm flex items-center">
        {icon && (
          <div
            className={`${
              tabActive === tabValue ? textColor[accentColor].dark : ""
            } mr-1.5`}
          >
            {icon}
          </div>
        )}
        {label}
        {badge > 0 && (
          <span
            aria-label={badgeLabel}
            className={`ml-1.5 min-w-[18px] rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode}`}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
    </button>
  );
};

export default Tab;
