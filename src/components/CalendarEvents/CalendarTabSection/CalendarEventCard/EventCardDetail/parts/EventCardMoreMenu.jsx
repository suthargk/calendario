import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import CalendarIcon from "../../../../../../assets/icons/CalendarIcon";
import CheckedIcon from "../../../../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../../../../assets/icons/CopyIcon";
import EditIcon from "../../../../../../assets/icons/EditIcon";
import ExternalLinkIcon from "../../../../../../assets/icons/ExternalLinkIcon";
import LinkIcon from "../../../../../../assets/icons/LinkIcon";
import MoreIcon from "../../../../../../assets/icons/MoreIcon";
import NextChevron from "../../../../../../assets/icons/NextChevron";
import PrevChevron from "../../../../../../assets/icons/PrevChevron";
import SparkleIcon from "../../../../../../assets/icons/SparkleIcon";
import TrashIcon from "../../../../../../assets/icons/TrashIcon";
import { getCalendarDisplayName } from "../../../../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../../../../i18n";
import { openAsk } from "../../../../../AskAI/askEvents";
import useAccentClasses from "../../../../../common/useAccentClasses";
import { fill } from "../../../../../CreateEvent/repeatLabels";

const IS_MAC = /mac|iphone|ipad/i.test(
  navigator.userAgentData?.platform || navigator.platform || "",
);
const MOD_LABEL = IS_MAC ? "⌘" : "Ctrl";

const ICON = { width: 16, height: 16 };

const DetailsIcon = () => (
  <svg {...ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 9h10M7 13h10M7 17h6" />
  </svg>
);

const OPEN_LABEL_KEYS = {
  google: "openInGoogleCalendar",
  outlook: "openInOutlookCalendar",
  zoom: "openCalendar",
};
const PROVIDER_NAMES = { google: "Google Calendar", outlook: "Outlook", zoom: "Zoom" };

const Shortcut = ({ keyLabel }) => (
  <kbd className="mt-0.5 flex shrink-0 items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-sans text-[10px] font-medium leading-4 text-gray-500 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-400">
    <span>{MOD_LABEL}</span>
    <span>{keyLabel}</span>
  </kbd>
);

// One action: an icon tile, a title with a line about what it does, and its
// shortcut or a chevron. `isActive` is the keyboard/hover highlight.
const MenuItem = ({ item, isActive, onActivate, onSelect }) => {
  const accent = useAccentClasses();
  const isDanger = item.tone === "danger";

  return (
    <button
      type="button"
      role="menuitem"
      data-menu-id={item.id}
      disabled={item.disabled}
      aria-current={item.isCurrent || undefined}
      onMouseEnter={() => onActivate(item.id)}
      onFocus={() => onActivate(item.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
      className={`flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left outline-none transition-colors disabled:cursor-default ${
        isActive && !item.disabled
          ? `${isDanger ? "bg-red-50 dark:bg-red-500/10" : accent.tint} ring-1 ring-inset ${
              isDanger ? "ring-red-100 dark:ring-red-500/20" : "ring-gray-200 dark:ring-slate-600"
            }`
          : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
          isDanger
            ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
            : item.isCopied
              ? "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400"
              : isActive
                ? "bg-white text-gray-800 shadow-sm dark:bg-slate-600 dark:text-slate-50"
                : "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300"
        }`}
      >
        {item.icon}
      </span>
      <span className="min-w-0 flex-1 pt-px">
        <span
          className={`block truncate text-[13px] font-medium ${
            isDanger ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-slate-50"
          }`}
        >
          {item.title}
        </span>
        {item.hint && (
          <span
            className={`mt-0.5 block text-[11px] leading-snug ${
              item.isCopied
                ? "text-green-600 dark:text-green-400"
                : "text-gray-500 dark:text-slate-400"
            }`}
          >
            {item.hint}
          </span>
        )}
      </span>
      {item.shortcut && <Shortcut keyLabel={item.shortcut.label} />}
      {item.submenu && (
        <NextChevron width={6} height={10} className="mt-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
      )}
      {item.isCurrent && (
        <CheckedIcon width={13} height={13} className={`mt-2 shrink-0 ${accent.text}`} />
      )}
    </button>
  );
};

const Divider = () => <div role="separator" className="mx-2 my-1 h-px bg-gray-200 dark:bg-slate-700" />;

// The trigger button, its portal-rendered menu (positioned by
// useMoreOptionMenu against `.app`'s bounds rather than the card itself, so
// it doesn't get clipped by the card list's own scroll area), and the
// full-screen backdrop that closes it on an outside click. "Move to
// calendar" swaps the menu's content for the list of calendars.
const EventCardMoreMenu = ({
  isMoreOptionOpen,
  setIsMoreOptionOpen,
  moreOptionMenuPosition,
  moreOptionButtonRef,
  moreOptionMenuRef,
  event,
  onShowDetail,
  onRequestEdit,
  onRequestDuplicate,
  onRequestDelete,
  moveTargets = [],
  onMoveToCalendar,
  // Opened by a right-click only (EventContextMenu): no "⋯" button.
  hideTrigger = false,
}) => {
  const { t } = useTranslation();
  const [view, setView] = useState("main");
  const [activeId, setActiveId] = useState(null);
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);
  const listRef = useRef(null);

  const provider = event.provider || "google";
  const htmlLink = event.htmlLink;
  const canMove = moveTargets.some((calendar) => calendar.id !== event.calendarId);

  const close = useCallback(() => setIsMoreOptionOpen(false), [setIsMoreOptionOpen]);

  useEffect(() => {
    if (isMoreOptionOpen) return;
    setView("main");
    setActiveId(null);
    setIsLinkCopied(false);
  }, [isMoreOptionOpen]);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current), []);

  const copyLink = () => {
    navigator.clipboard.writeText(htmlLink);
    setIsLinkCopied(true);
    clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(close, 800);
  };

  const mainItems = [
    { id: "details", icon: <DetailsIcon />, title: t("viewDetails"), hint: t("viewDetailsHint"), run: onShowDetail },
    onRequestEdit && {
      id: "edit",
      icon: <EditIcon {...ICON} />,
      title: t("editEvent"),
      hint: t("editEventHint"),
      shortcut: { key: "e", label: "E" },
      run: onRequestEdit,
    },
    event.provider !== "zoom" && {
      id: "ask",
      icon: <SparkleIcon {...ICON} />,
      title: t("askAboutEvent"),
      hint: t("askAboutEventHint"),
      run: () => openAsk({ pinned: event }),
    },
    htmlLink && {
      id: "open",
      icon: <ExternalLinkIcon {...ICON} />,
      title: t(OPEN_LABEL_KEYS[provider] || "openInGoogleCalendar"),
      hint: fill(t("openEventHint"), { provider: PROVIDER_NAMES[provider] || PROVIDER_NAMES.google }),
      shortcut: { key: "o", label: "O" },
      run: () => window.open(htmlLink, "_blank", "noreferrer"),
    },
    onRequestDuplicate && {
      id: "duplicate",
      icon: <CopyIcon {...ICON} />,
      title: t("duplicateEvent"),
      hint: t("duplicateEventHint"),
      run: onRequestDuplicate,
    },
    htmlLink && {
      id: "copy",
      icon: isLinkCopied ? <CheckedIcon width={14} height={14} /> : <LinkIcon {...ICON} />,
      title: t("copyEventLink"),
      hint: isLinkCopied ? t("linkCopied") : t("copyEventLinkHint"),
      isCopied: isLinkCopied,
      shortcut: { key: "l", label: "L" },
      keepOpen: true,
      run: copyLink,
    },
    canMove && "divider",
    canMove && {
      id: "move",
      icon: <CalendarIcon {...ICON} />,
      title: t("moveToCalendar"),
      hint: t("moveToCalendarHint"),
      submenu: true,
      keepOpen: true,
      run: () => {
        setView("move");
        setActiveId(null);
      },
    },
    onRequestDelete && "divider",
    onRequestDelete && {
      id: "delete",
      tone: "danger",
      icon: <TrashIcon {...ICON} />,
      title: t("deleteEventMenu"),
      hint: t("deleteEventHint"),
      shortcut: { key: "Backspace", label: "⌫" },
      run: onRequestDelete,
    },
  ].filter(Boolean);

  const moveItems = moveTargets.map((calendar) => {
    const isCurrent = calendar.id === event.calendarId;
    return {
      id: `calendar-${calendar.id}`,
      icon: (
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: calendar.backgroundColor || "#4285F4" }}
        />
      ),
      title: getCalendarDisplayName(calendar, t),
      isCurrent,
      disabled: isCurrent,
      run: () => onMoveToCalendar(calendar),
    };
  });

  const items = view === "move" ? moveItems : mainItems;

  const select = (item) => {
    if (item.disabled) return;
    if (!item.keepOpen) close();
    item.run();
  };

  // Arrow keys walk the actions, Enter picks the highlighted one, Escape
  // backs out of the calendar list or closes the menu, and the shortcuts
  // shown beside an action run it directly. Capture phase + stopPropagation
  // so Escape doesn't also close the card (or the timeline popup) beneath.
  useEffect(() => {
    if (!isMoreOptionOpen) return undefined;

    const onKeyDown = (e) => {
      const selectable = items.filter((item) => item !== "divider" && !item.disabled);
      const index = selectable.findIndex((item) => item.id === activeId);

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (view === "move") setView("main");
        else close();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === "ArrowDown" ? 1 : -1;
        const next = selectable[(index + step + selectable.length) % selectable.length];
        if (next) {
          setActiveId(next.id);
          listRef.current?.querySelector(`[data-menu-id="${next.id}"]`)?.focus();
        }
        return;
      }
      if ((e.key === "ArrowLeft" && view === "move") || (e.key === "ArrowRight" && activeId === "move")) {
        e.preventDefault();
        e.stopPropagation();
        setView(view === "move" ? "main" : "move");
        setActiveId(null);
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        const item = mainItems.find(
          (candidate) => candidate.shortcut && candidate.shortcut.key.toLowerCase() === e.key.toLowerCase(),
        );
        if (!item || view !== "main") return;
        e.preventDefault();
        e.stopPropagation();
        select(item);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  // Opening (and switching pages) starts the keyboard on the first action.
  useEffect(() => {
    if (!isMoreOptionOpen) return;
    const first = listRef.current?.querySelector('[role="menuitem"]:not([disabled])');
    first?.focus({ preventScroll: true });
  }, [isMoreOptionOpen, view]);

  const position = moreOptionMenuPosition;

  return (
    <>
      {!hideTrigger && (
        <button
          ref={moreOptionButtonRef}
          type="button"
          aria-label={t("more")}
          aria-haspopup="menu"
          aria-expanded={isMoreOptionOpen}
          onClick={(e) => {
            e.stopPropagation();
            setIsMoreOptionOpen(!isMoreOptionOpen);
          }}
          className={`absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
            isMoreOptionOpen
              ? "bg-gray-200 text-gray-800 dark:bg-slate-500 dark:text-slate-50"
              : "text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-600 dark:hover:text-slate-200"
          }`}
        >
          <MoreIcon width={16} height={16} />
        </button>
      )}

      {createPortal(
        <AnimatePresence>
          {isMoreOptionOpen && (
            <motion.div
              ref={moreOptionMenuRef}
              role="menu"
              aria-label={view === "move" ? t("moveToCalendar") : t("more")}
              initial={{ opacity: 0, scale: 0.96, y: position?.openUpward ? 4 : -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "fixed",
                top: position ? position.top : -9999,
                bottom: position?.bottom,
                left: position ? position.left : -9999,
                transformOrigin: `${position?.caretLeft ?? 0}px ${position?.openUpward ? "100%" : "0%"}`,
              }}
              className="z-50 w-[296px] max-w-[calc(100vw-16px)] rounded-xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-slate-600/80 dark:bg-slate-800 dark:shadow-black/50"
            >
              {/* Caret pointing at the button (none at a right-click). */}
              {position && !position.atPoint && (
                <span
                  aria-hidden="true"
                  style={{ left: position.caretLeft - 6 }}
                  className={`absolute h-3 w-3 rotate-45 border-gray-200 bg-white dark:border-slate-600/80 dark:bg-slate-800 ${
                    position.openUpward ? "-bottom-1.5 border-b border-r" : "-top-1.5 border-l border-t"
                  }`}
                />
              )}

              <div
                ref={listRef}
                style={{ maxHeight: position?.maxHeight }}
                className="relative overflow-y-auto p-1.5"
              >
                {view === "move" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setView("main")}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-800 dark:text-slate-400 dark:hover:bg-slate-700/60 dark:hover:text-slate-100"
                    >
                      <PrevChevron width={6} height={10} />
                      {t("moveToCalendar")}
                    </button>
                    <Divider />
                  </>
                )}

                {items.map((item, index) =>
                  item === "divider" ? (
                    <Divider key={`divider-${index}`} />
                  ) : (
                    <MenuItem
                      key={item.id}
                      item={item}
                      isActive={activeId === item.id}
                      onActivate={setActiveId}
                      onSelect={select}
                    />
                  ),
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.querySelector(".app"),
      )}

      {isMoreOptionOpen &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            // A right-click elsewhere closes it too, rather than stacking the
            // browser's own menu on top.
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              close();
            }}
            className="absolute inset-0 z-40"
          />,
          document.querySelector(".app"),
        )}
    </>
  );
};

export default EventCardMoreMenu;
