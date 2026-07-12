import React from "react";

const AppLoader = ({ title, description }) => {
  return (
    <div className="flex flex-col items-center justify-center gap-5 h-full w-full text-center px-8">
      <div className="relative flex items-center justify-center w-12 h-12">
        <div className="absolute w-12 h-12 rounded-full bg-blue-500/15 dark:bg-blue-400/10 blur-md" />
        <div className="absolute w-10 h-10 rounded-full border-[3px] border-gray-100 dark:border-slate-700/60" />
        <div
          className="absolute w-10 h-10 rounded-full border-[3px] border-transparent border-t-blue-500 dark:border-t-blue-400 animate-spin"
          style={{ animationDuration: "0.8s" }}
        />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-gray-800 dark:text-slate-50">
          {title}
        </p>
        {description && (
          <p className="text-xs font-medium text-gray-400 dark:text-slate-500">
            {description}
          </p>
        )}
      </div>
    </div>
  );
};

export default AppLoader;
