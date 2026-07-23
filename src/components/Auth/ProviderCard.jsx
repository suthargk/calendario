import React from "react";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";

const ProviderCard = ({
  Icon,
  title,
  subtitle,
  loadingText,
  isLoading,
  onClick,
  isPanel,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      className="flex items-center justify-between w-[70%] pl-4 border border-gray-100 dark:border-slate-700 dark:hover:bg-slate-800 rounded-lg duration-300 hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed text-left px-4 py-1.5"
    >
      <div className="flex items-center gap-2.5">
        <Icon width={20} height={20} className="shrink-0" />
        <div className="min-w-0">
          <p className="font-medium text-gray-800 dark:text-slate-50 text-xs">
            {title}
          </p>
          {isPanel && (
            <p className="text-gray-500 dark:text-slate-400 truncate text-[10px]">
              {isLoading ? loadingText : subtitle}
            </p>
          )}
        </div>
      </div>
      {isLoading && (
        <SpinnerIcon
          width={14}
          height={14}
          className="shrink-0 text-gray-300 dark:text-slate-600 fill-blue-600 dark:fill-blue-400"
        />
      )}
    </button>
  );
};

export default ProviderCard;
