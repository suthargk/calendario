// The small "G" / "MS" chip that says which service a task lives in.
const ProviderBadge = ({ provider, t, className = "" }) => {
  const isGoogle = provider === "google";
  return (
    <span
      title={t(isGoogle ? "googleTasks" : "microsoftToDo")}
      aria-label={t(isGoogle ? "googleTasks" : "microsoftToDo")}
      className={`inline-flex h-4 shrink-0 items-center rounded px-1 text-[10px] font-bold leading-none ${
        isGoogle
          ? "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-200"
          : "bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
      } ${className}`}
    >
      {isGoogle ? "G" : "MS"}
    </span>
  );
};

export default ProviderBadge;
