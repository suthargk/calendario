import React from "react";

import { useTranslation } from "../../../i18n";
import useAccentClasses from "../../common/useAccentClasses";

// One integration row: icon, name, connection status and description, with a
// Connect or Disconnect button depending on where it currently stands.
const Integration = ({
  icon,
  title,
  description,
  isConnected,
  disabled,
  onConnect,
  onDisconnect,
  className = "",
}) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-2.5 dark:border-slate-700/60 ${className}`}
    >
      <div className="shrink-0 rounded-lg border border-gray-200 p-1.5 dark:border-slate-700">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        {/* The button sits on the title row, so the description below it keeps
            the column's full width instead of wrapping around the button. */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium text-gray-900 dark:text-slate-50">
              {title}
            </span>
            <span
              className={`flex items-center gap-1.5 text-[11px] font-medium ${
                isConnected
                  ? "text-green-600 dark:text-green-400"
                  : "text-red-500 dark:text-red-400"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isConnected ? "bg-green-500" : "bg-red-500"
                }`}
              />
              {isConnected ? t("statusConnected") : t("statusNotConnected")}
            </span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={isConnected ? onDisconnect : onConnect}
            className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${
              isConnected
                ? "border-red-300 text-red-600 hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
                : `${accent.border} ${accent.text} hover:bg-gray-50 dark:hover:bg-slate-800`
            } ${accent.focus}`}
          >
            {isConnected ? t("disconnectProvider") : t("connectProvider")}
          </button>
        </div>
        <span className="mt-0.5 block text-[11px] leading-snug text-gray-500 dark:text-slate-400">
          {description}
        </span>
      </div>
    </div>
  );
};

export default Integration;
