import React from "react";

const SearchEventRowSkeleton = () => (
  <div className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg animate-pulse">
    <span className="shrink-0 w-2 h-2 rounded-full bg-gray-200 dark:bg-slate-700" />
    <div className="flex-1 min-w-0 space-y-1.5">
      <div className="h-2.5 w-2/5 rounded-full bg-gray-200 dark:bg-slate-700" />
      <div className="h-2 w-3/5 rounded-full bg-gray-100 dark:bg-slate-700" />
    </div>
    <div className="h-3 w-3 rounded-sm bg-gray-200 dark:bg-slate-700 shrink-0" />
  </div>
);

export default SearchEventRowSkeleton;
