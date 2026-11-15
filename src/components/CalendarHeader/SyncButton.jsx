import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import SyncIcon from "../../assets/icons/SyncIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import { useTranslation } from "../../i18n";
import ToolTip from "../common/ToolTip";
import useAccentClasses from "../common/useAccentClasses";
import { formatRelativeTime } from "../Setting/accountUtils";
import useRelativeTimeTick from "../Setting/hooks/useRelativeTimeTick";
import { PROVIDER_META } from "../Setting/providers";
import useCalendarSync from "./useCalendarSync";
import { SYNC_NOW } from "../AskAI/askEvents";

// How long the button shows its green check after a clean sync.
const SYNCED_BADGE_MS = 2500;
// Lets the finished rows register before the popover closes itself — counted
// from the end of the sync, or from when the pointer leaves the popover if
// it's resting on it then.
const AUTO_CLOSE_DELAY_MS = 600;

// Filled green check — a finished provider, the "last synced" footer, and
// the button itself right after a clean sync.
const DoneBadge = ({ size = "h-4 w-4" }) => (
  <span
    className={`flex shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white dark:bg-emerald-500/90 ${size}`}
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="h-[65%] w-[65%]" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  </span>
);

const StatusIcon = ({ status, accent, t }) => {
  switch (status) {
    case "syncing":
      return <SpinnerIcon className={`h-4 w-4 ${accent.text}`} />;
    case "error":
      return (
        <span title={t("syncFailedShort")} className="flex">
          <WarningIcon className="h-4 w-4 text-rose-500 dark:text-rose-400" />
        </span>
      );
    case "needsReauth":
      return (
        <span title={t("reconnectNeeded")} className="flex">
          <WarningIcon className="h-4 w-4 text-amber-500 dark:text-amber-400" />
        </span>
      );
    default:
      return <DoneBadge />;
  }
};

// Header button that re-syncs every connected calendar. Opening it starts a
// sync and shows each provider's progress, plus when things last synced.
// A clean sync closes the popover and briefly swaps the icon for a green
// check with "Synced just now" — held off while the pointer is over the
// button or popover, so it doesn't vanish while being read; a failed one
// leaves the popover open so the problem row stays visible.
const SyncButton = ({ currentFullDate }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { providers, statuses, isSyncing, hasError, lastSyncedAt, sync } =
    useCalendarSync(currentFullDate);
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [justSynced, setJustSynced] = useState(false);
  const containerRef = useRef(null);
  const closeTimerRef = useRef(null);
  // Whether the pointer is over the button or the popover, and whether a
  // clean sync is waiting for it to leave before closing.
  const isPointerInsideRef = useRef(false);
  const isCloseWaitingRef = useRef(false);
  useRelativeTimeTick();

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  // Closed by the user (click, outside press, Escape): nothing left to wait for.
  const close = () => {
    clearTimeout(closeTimerRef.current);
    isCloseWaitingRef.current = false;
    setIsOpen(false);
  };

  useEffect(() => {
    if (!justSynced) return undefined;
    const timeout = setTimeout(() => setJustSynced(false), SYNCED_BADGE_MS);
    return () => clearTimeout(timeout);
  }, [justSynced]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  // Ask's "sync now" runs the same sync, popover and all.
  const runSyncRef = useRef(null);
  useEffect(() => {
    const onSyncNow = () => {
      setIsOpen(true);
      runSyncRef.current?.();
    };
    window.addEventListener(SYNC_NOW, onSyncNow);
    return () => window.removeEventListener(SYNC_NOW, onSyncNow);
  }, []);

  if (!providers.length) return null;

  const scheduleAutoClose = () => {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      isCloseWaitingRef.current = false;
      setIsOpen(false);
      setJustSynced(true);
    }, AUTO_CLOSE_DELAY_MS);
  };

  const runSync = async () => {
    clearTimeout(closeTimerRef.current);
    isCloseWaitingRef.current = false;
    setJustSynced(false);
    if (!(await sync())) return;
    isCloseWaitingRef.current = true;
    if (!isPointerInsideRef.current) scheduleAutoClose();
  };
  runSyncRef.current = runSync;

  // Resting on the button or popover holds the auto-close; leaving starts it.
  // Crossing the small gap between the two briefly counts as leaving, so
  // coming back in cancels the countdown.
  const handlePointerEnter = () => {
    isPointerInsideRef.current = true;
    clearTimeout(closeTimerRef.current);
  };
  const handlePointerLeave = () => {
    isPointerInsideRef.current = false;
    if (isCloseWaitingRef.current) scheduleAutoClose();
  };

  const handleClick = () => {
    if (isOpen) {
      close();
      return;
    }
    setIsOpen(true);
    setIsHovered(false);
    runSync();
  };

  const [title, subtitle] = isSyncing
    ? [t("syncingCalendars"), t("fetchingLatestEvents")]
    : hasError
      ? [t("syncIncomplete"), t("syncIncompleteDescription")]
      : [t("calendarsSynced"), t("eventsUpToDate")];

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className="relative flex"
    >
      <button
        type="button"
        aria-label={t("syncNow")}
        aria-expanded={isOpen}
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        className={`relative rounded-md p-1 duration-300 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-700 dark:hover:text-slate-50 ${accent.focus} ${
          isOpen || justSynced
            ? "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-50"
            : ""
        }`}
      >
        {justSynced ? (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className="flex"
          >
            <DoneBadge size="h-[18px] w-[18px]" />
          </motion.span>
        ) : (
          <SyncIcon
            width={18}
            height={18}
            className={isSyncing ? "animate-spin" : ""}
          />
        )}
        {(isSyncing || hasError) && (
          <span
            className={`absolute right-0 top-0 h-1.5 w-1.5 rounded-full ${
              isSyncing ? accent.fill : "bg-rose-500"
            }`}
          />
        )}
        {isHovered && !isOpen && !justSynced && <ToolTip text={t("syncNow")} />}
      </button>

      <AnimatePresence>
        {justSynced && !isOpen && (
          // Fades opacity only: animating a transform would override the
          // translate class that centres it.
          <motion.span
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute left-1/2 top-full z-40 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 shadow-md dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {t("syncedJustNow")}
          </motion.span>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label={title}
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            // Pulled right past the Full Calendar and Settings buttons so it
            // lines up with the header's edge; the caret points back here.
            style={{ transformOrigin: "65% 0" }}
            className="absolute right-[-64px] top-full z-40 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-3 text-left shadow-lg dark:border-slate-700 dark:bg-slate-800"
          >
            <span className="absolute -top-[5px] right-[72px] h-2.5 w-2.5 rotate-45 border-l border-t border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800" />

            <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">
              {title}
            </p>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">
              {subtitle}
            </p>

            <ul className="mt-2.5 space-y-2">
              {providers.map((provider) => {
                const { Icon, label } = PROVIDER_META[provider];
                return (
                  <li key={provider} className="flex items-center gap-2">
                    <Icon width={18} height={18} className="shrink-0" />
                    <span className="flex-1 text-xs font-medium text-gray-700 dark:text-slate-200">
                      {label}
                    </span>
                    <StatusIcon status={statuses[provider]} accent={accent} t={t} />
                  </li>
                );
              })}
            </ul>

            <div className="mt-3 flex items-center gap-1.5 border-t border-gray-100 pt-2.5 text-[11px] text-gray-500 dark:border-slate-700 dark:text-slate-400">
              <DoneBadge size="h-3.5 w-3.5" />
              <span className="flex-1 truncate">
                {`${t("lastSynced")} ${formatRelativeTime(lastSyncedAt, t)}`}
              </span>
              {!isSyncing && (
                <button
                  type="button"
                  onClick={runSync}
                  className={`shrink-0 rounded font-medium hover:underline ${accent.text} ${accent.focus}`}
                >
                  {t("syncNow")}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SyncButton;
