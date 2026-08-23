const InfoRow = ({ icon, label, value }) => (
  <div className="flex items-center gap-1 text-left">
    <span className="flex w-4 shrink-0 justify-center text-gray-500 dark:text-slate-400">
      {icon}
    </span>
    <span className="w-24 shrink-0 text-xs font-medium text-gray-700 dark:text-slate-300">
      {label}
    </span>
    <span className="min-w-0 flex-1 truncate text-xs text-gray-600 dark:text-slate-400">
      {value}
    </span>
  </div>
);

export default InfoRow;
