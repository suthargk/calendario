import React from "react";

const SkeletonEventCard = () => {
  return (
    <div className="w-full p-2 rounded-xl border border-gray-100 dark:border-slate-700 flex items-center animate-pulse">
      <div className="h-9 w-9 rounded-full bg-gray-200 dark:bg-slate-700 shrink-0" />
      <div className="flex-1 space-y-2 min-w-0">
        <div className="h-2.5 w-3/5 rounded-full bg-gray-200 dark:bg-slate-700" />
        <div className="h-2 w-2/5 rounded-full bg-gray-100 dark:bg-slate-700" />
      </div>
      <div className="h-7 w-7 rounded-full bg-gray-200 dark:bg-slate-700 shrink-0" />
    </div>
  );
};

export default SkeletonEventCard;
