import { useState } from "react";

import { motion } from "framer-motion";

import CloseIcon from "../../../assets/icons/CloseIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import TaskIcon from "../../../assets/icons/TaskIcon";
import { connectTasks } from "../../../store/services/tasks";
import useAccentClasses from "../../common/useAccentClasses";
import { describeTasksConnectError } from "../../Setting/hooks/accountErrors";
import { fillText } from "../taskLabels";
import ProviderBadge from "./ProviderBadge";

const DISMISSED_KEY = "tasks_connect_dismissed";

const readDismissed = () => {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY)) || [];
  } catch {
    return [];
  }
};

// Connect tasks for one account, with its own progress and error.
const useConnect = (t) => {
  const [connectingKey, setConnectingKey] = useState(null);
  const [error, setError] = useState(null);
  const connect = async (account) => {
    setConnectingKey(account.key);
    setError(null);
    try {
      await connectTasks(account.provider, account.id);
    } catch (err) {
      console.log("Unable to connect tasks:", err);
      setError(describeTasksConnectError(err, account.provider, t));
    } finally {
      setConnectingKey(null);
    }
  };
  return { connectingKey, error, connect };
};

const ConnectButton = ({ account, connectingKey, onConnect, t, accent, compact = false }) => (
  <button
    type="button"
    onClick={() => onConnect(account)}
    disabled={!!connectingKey}
    className={`flex items-center gap-2 rounded-lg border text-left font-medium duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${accent.focus} ${
      compact
        ? `shrink-0 px-2.5 py-1 text-xs ${accent.text} ${accent.border} ${accent.tint}`
        : "w-full border-gray-200 bg-white px-3 py-2 text-[13px] text-gray-900 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:hover:bg-slate-700"
    }`}
  >
    {connectingKey === account.key ? (
      <SpinnerIcon width={14} height={14} />
    ) : (
      !compact && <ProviderBadge provider={account.taskProvider} t={t} />
    )}
    {compact ? (
      t(connectingKey === account.key ? "connecting" : "connectTasks")
    ) : (
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          {fillText(t("connectService"), {
            service: t(account.taskProvider === "google" ? "googleTasks" : "microsoftToDo"),
          })}
        </span>
        {account.email && (
          <span className="block truncate text-[11px] font-normal text-gray-500 dark:text-slate-400">
            {account.email}
          </span>
        )}
      </span>
    )}
  </button>
);

// Nothing connected yet: what tasks in Calendario are, and a Connect button
// per account.
export const ConnectTasksEmptyState = ({ accounts, t }) => {
  const accent = useAccentClasses();
  const { connectingKey, error, connect } = useConnect(t);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/60 px-5 py-5 text-center dark:border-slate-700 dark:bg-slate-800/30"
    >
      <div className={`flex h-12 w-12 items-center justify-center rounded-full ${accent.soft} ${accent.text}`}>
        <TaskIcon width={24} height={24} />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">{t("tasksConnectTitle")}</h2>
        <p className="text-sm leading-relaxed text-gray-500 dark:text-slate-400">{t("tasksConnectBody")}</p>
      </div>
      <div className="w-full space-y-2">
        {accounts.map((account) => (
          <ConnectButton
            key={account.key}
            account={account}
            connectingKey={connectingKey}
            onConnect={connect}
            t={t}
            accent={accent}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </motion.div>
  );
};

// Some accounts connected, others not: one slim, dismissible line each.
export const ConnectTasksBanner = ({ accounts, t }) => {
  const accent = useAccentClasses();
  const { connectingKey, error, connect } = useConnect(t);
  const [dismissed, setDismissed] = useState(readDismissed);
  const shown = accounts.filter((account) => !dismissed.includes(account.key));
  if (!shown.length) return null;

  const dismiss = (key) => {
    const next = [...dismissed, key];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // Shows again next time.
    }
  };

  return (
    <div className="space-y-1.5">
      {shown.map((account) => (
        <div
          key={account.key}
          role="group"
          aria-label={fillText(t("tasksConnectBanner"), {
            service: t(account.taskProvider === "google" ? "googleTasks" : "microsoftToDo"),
            email: account.email,
          })}
          className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 dark:border-slate-600"
        >
          <ProviderBadge provider={account.taskProvider} t={t} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[12px] font-medium text-gray-700 dark:text-slate-200">
              {t(account.taskProvider === "google" ? "googleTasks" : "microsoftToDo")}
            </span>
            {account.email && (
              <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                {account.email}
              </span>
            )}
          </span>
          <ConnectButton
            account={account}
            connectingKey={connectingKey}
            onConnect={connect}
            t={t}
            accent={accent}
            compact
          />
          <button
            type="button"
            onClick={() => dismiss(account.key)}
            aria-label={t("dismiss")}
            className={`shrink-0 rounded p-0.5 text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 ${accent.focus}`}
          >
            <CloseIcon width={12} height={12} />
          </button>
        </div>
      ))}
      {error && (
        <p role="alert" className="px-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};
