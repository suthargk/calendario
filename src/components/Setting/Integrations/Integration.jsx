import React, { useState } from "react";

import NextChevron from "../../../assets/icons/NextChevron";
import Switch from "../../common/Switch";
import useAccentClasses from "../../common/useAccentClasses";

const Integration = ({
  handleSwitch = () => {},
  icon,
  id,
  title,
  description,
  className,
  disabled,
  initialValue,
  // Opens this provider's account page. Only offered while it is connected —
  // there is no account to open otherwise.
  onOpenDetail,
}) => {
  const accent = useAccentClasses();
  const [toggle, setToggle] = useState(initialValue);

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-2 dark:border-slate-700/60 ${className}`}
    >
      <div className="shrink-0 rounded-lg border border-gray-200 p-1.5 dark:border-slate-700">
        {icon}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-gray-900 dark:text-slate-50">
          {title}
        </span>
        <span className="text-xs text-gray-500 dark:text-slate-400">
          {description}
        </span>
      </div>
      <div className="shrink-0">
        <Switch
          disabled={disabled}
          checked={toggle}
          id={id}
          onChange={() => {
            const next = !toggle;
            setToggle(next);
            handleSwitch(next);
          }}
        />
      </div>
      {onOpenDetail && (
        // The slot is reserved even when nothing is shown, so every row's
        // switch lines up whether or not its provider is connected.
        <div className="-ml-1 flex h-6 w-6 shrink-0 items-center justify-center">
          {initialValue && (
            <button
              type="button"
              onClick={onOpenDetail}
              aria-label={title}
              className={`rounded p-1 ${accent.focus}`}
            >
              <NextChevron className="h-2.5 w-2.5 text-gray-300 dark:text-slate-600" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Integration;
