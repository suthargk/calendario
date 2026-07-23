import React, { useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AccentColorContext } from "../../../App";
import BellIcon from "../../../assets/icons/BellIcon";
import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CheckedIcon from "../../../assets/icons/CheckedIcon";
import EditIcon from "../../../assets/icons/EditIcon";
import LinkIcon from "../../../assets/icons/LinkIcon";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import Reminder from "../Reminder";

const CALENDAR_HOME_URL = {
  google: "https://calendar.google.com/calendar/r",
  outlook: "https://outlook.office.com/calendar/view/month",
  zoom: "https://zoom.us/meeting",
};

// There's no in-extension event editor or reminder editor — these are all
// real, functional destinations/actions rather than stand-ins: Edit and
// Open Calendar both go to the provider's own web UI (the only place that
// editing capability actually lives), Copy Link copies the event's real
// shareable URL, and Reminder just reveals the already-fetched reminder
// info the app has (read-only, since there's no update-reminder API wired
// up anywhere in this app).
const QuickActions = ({ htmlLink, provider, reminders }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const copiedTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  const handleCopyLink = (e) => {
    e.stopPropagation();
    if (!htmlLink) return;
    navigator.clipboard.writeText(htmlLink);

    setIsLinkCopied(true);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setIsLinkCopied(false), 1500);
  };

  const buttonClassName =
    "flex-1 min-w-0 flex flex-col items-center justify-center gap-2 py-2 px-2 hover:bg-gray-50 dark:hover:bg-slate-700 duration-200";
  const iconWrapClassName = `shrink-0 flex items-center justify-center ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.dark}`;
  const labelClassName =
    "block w-full truncate text-[11px] leading-tight text-center text-gray-600 dark:text-slate-300";
  // A short divider that doesn't touch the row's top/bottom edge, kept as
  // its own element (not Tailwind's `divide-x` border) so it's independent
  // of each button's own box — otherwise the hover background would be
  // constrained to whatever height the divider implies instead of filling
  // the full row.
  const dividerClassName =
    "self-center w-px h-10 shrink-0 bg-gray-200 dark:bg-slate-700";

  return (
    <div>
      <div className="flex items-stretch border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <a
          href={htmlLink}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={buttonClassName}
        >
          <span className={iconWrapClassName}>
            <EditIcon width={16} height={16} />
          </span>
          <span className={labelClassName}>{t("edit")}</span>
        </a>

        <span className={dividerClassName} />

        <button
          type="button"
          onClick={handleCopyLink}
          className={buttonClassName}
        >
          <span className={iconWrapClassName}>
            <AnimatePresence mode="wait" initial={false}>
              {isLinkCopied ? (
                <motion.span
                  key="copied"
                  initial={{ scale: 0.4, opacity: 0, rotate: -45 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="flex text-green-600 dark:text-green-400"
                >
                  <CheckedIcon width={16} height={16} />
                </motion.span>
              ) : (
                <motion.span
                  key="link"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="flex"
                >
                  <LinkIcon width={16} height={16} />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className={labelClassName}>
            {isLinkCopied ? t("linkCopied") : t("copyLink")}
          </span>
        </button>

        <span className={dividerClassName} />

        <a
          href={CALENDAR_HOME_URL[provider] || CALENDAR_HOME_URL.google}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={buttonClassName}
        >
          <span className={iconWrapClassName}>
            <CalendarIcon width={16} height={16} />
          </span>
          <span className={labelClassName}>{t("openCalendar")}</span>
        </a>

        <span className={dividerClassName} />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsReminderOpen((open) => !open);
          }}
          className={buttonClassName}
        >
          <span className={iconWrapClassName}>
            <BellOutlineIcon width={16} height={16} />
          </span>
          <span className={labelClassName}>{t("reminder")}</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isReminderOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-2">
              {reminders?.overrides?.length || reminders?.useDefault ? (
                <Reminder
                  reminders={reminders}
                  icon={
                    <BellIcon
                      width={16}
                      height={16}
                      className="text-gray-600 dark:text-slate-50"
                    />
                  }
                />
              ) : (
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  {t("noReminder")}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuickActions;
