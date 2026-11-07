import { useEffect, useRef } from "react";

import CloseIcon from "../../assets/icons/CloseIcon";
import CommandIcon from "../../assets/icons/CommandIcon";
import SearchIcon from "../../assets/icons/SearchIcon";
import { useTranslation } from "../../i18n";
import useAccentClasses from "../common/useAccentClasses";

export const FOCUS_TASK_SEARCH = "calendario:focus-task-search";

// The search bar's place on the Tasks tab: a real input that filters the
// tasks as you type (Cmd/Ctrl+K focuses it there, instead of opening the
// event search page). Escape clears it.
const TaskSearchBar = ({ value, onChange }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const inputRef = useRef(null);

  useEffect(() => {
    const focus = () => inputRef.current?.focus();
    window.addEventListener(FOCUS_TASK_SEARCH, focus);
    return () => window.removeEventListener(FOCUS_TASK_SEARCH, focus);
  }, []);

  return (
    <div className="relative w-full">
      <SearchIcon className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onChange("");
          }
        }}
        placeholder={t("searchTasks")}
        aria-label={t("searchTasks")}
        style={{ borderWidth: 1, paddingBottom: "5px", paddingTop: "5px" }}
        className={`w-full rounded-xl border-gray-200 bg-white py-1.5 pl-9 pr-16 text-sm text-gray-900 placeholder:font-light placeholder:text-gray-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden ${accent.focus} focus-visible:outline-offset-[-2px]`}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label={t("clearSearch")}
          className={`absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 ${accent.focus}`}
        >
          <CloseIcon width={12} height={12} />
        </button>
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5 text-gray-400"
        >
          <span className="rounded bg-gray-100 p-1 dark:bg-slate-700">
            <CommandIcon width={12} height={12} />
          </span>
          <span className="flex h-[20px] w-[20px] items-center justify-center rounded bg-gray-100 p-1 text-[12px] leading-none dark:bg-slate-700">
            K
          </span>
        </span>
      )}
    </div>
  );
};

export default TaskSearchBar;
