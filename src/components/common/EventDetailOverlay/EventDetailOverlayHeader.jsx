import React, { useEffect, useRef, useState } from "react";

import CheckedIcon from "../../../assets/icons/CheckedIcon";
import EditIcon from "../../../assets/icons/EditIcon";
import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import LinkIcon from "../../../assets/icons/LinkIcon";
import MoreIcon from "../../../assets/icons/MoreIcon";
import TrashIcon from "../../../assets/icons/TrashIcon";
import { useTranslation } from "../../../i18n";
import BackButton from "../BackButton";
import useAccentClasses from "../useAccentClasses";

const OPEN_LABEL_KEYS = {
  google: "openInGoogleCalendar",
  outlook: "openInOutlookCalendar",
  zoom: "openCalendar",
};

const MENU_ITEM =
  "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] whitespace-nowrap transition-colors";

const ROUND_BUTTON =
  "flex h-7 w-7 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-200 dark:text-slate-300 dark:hover:bg-slate-600";

const PageHeader = ({
  setIsEventDetailOverlayOpen,
  onEditEvent,
  onDeleteEvent,
  htmlLink,
  provider,
}) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current), []);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(htmlLink);
    setIsLinkCopied(true);
    clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => {
      setIsLinkCopied(false);
      setIsMoreOptionOpen(false);
    }, 900);
  };

  const hasMenu = Boolean(htmlLink || onDeleteEvent);

  return (
    <div className="relative flex h-11 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-2.5 dark:border-slate-800 dark:bg-slate-900">
      <BackButton onClick={() => setIsEventDetailOverlayOpen(false)} />

      <div className="flex items-center gap-1.5">
        {onEditEvent && (
          <button
            type="button"
            onClick={onEditEvent}
            aria-label={t("editEvent")}
            title={t("editEvent")}
            className={`${ROUND_BUTTON} bg-gray-100 dark:bg-slate-700 ${accent.focus}`}
          >
            <EditIcon width={14} height={14} />
          </button>
        )}

        {hasMenu && (
          <div>
            <button
              type="button"
              aria-label={t("more")}
              aria-haspopup="menu"
              aria-expanded={isMoreOptionOpen}
              onClick={() => setIsMoreOptionOpen(!isMoreOptionOpen)}
              className={`${ROUND_BUTTON} ${accent.focus} ${
                isMoreOptionOpen
                  ? "bg-gray-200 dark:bg-slate-600"
                  : "bg-gray-100 dark:bg-slate-700"
              }`}
            >
              <MoreIcon width={16} height={16} />
            </button>

            {isMoreOptionOpen && (
              <>
                <div
                  onClick={() => setIsMoreOptionOpen(false)}
                  className="fixed inset-0 z-10"
                />
                <div
                  role="menu"
                  className="absolute right-2.5 top-10 z-20 min-w-[180px] space-y-0.5 rounded-lg border border-gray-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800"
                >
                  {htmlLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleCopyLink}
                      className={`${MENU_ITEM} text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-700`}
                    >
                      {isLinkCopied ? (
                        <CheckedIcon
                          width={14}
                          height={14}
                          className="text-green-600 dark:text-green-400"
                        />
                      ) : (
                        <LinkIcon
                          width={14}
                          height={14}
                          className="text-gray-500 dark:text-slate-400"
                        />
                      )}
                      {isLinkCopied ? t("linkCopied") : t("copyLink")}
                    </button>
                  )}
                  {htmlLink && (
                    <a
                      role="menuitem"
                      href={htmlLink}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setIsMoreOptionOpen(false)}
                      className={`${MENU_ITEM} text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-700`}
                    >
                      <ExternalLinkIcon
                        width={14}
                        height={14}
                        className="text-gray-500 dark:text-slate-400"
                      />
                      {t(OPEN_LABEL_KEYS[provider] || "openInGoogleCalendar")}
                    </a>
                  )}
                  {onDeleteEvent && (
                    <>
                      {htmlLink && (
                        <div className="mx-1 my-1 h-px bg-gray-200 dark:bg-slate-700" />
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMoreOptionOpen(false);
                          onDeleteEvent();
                        }}
                        className={`${MENU_ITEM} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10`}
                      >
                        <TrashIcon width={14} height={14} />
                        {t("deleteEvent")}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PageHeader;
