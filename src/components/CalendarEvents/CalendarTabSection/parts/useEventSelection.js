import { useCallback, useEffect, useState } from "react";

import {
  OPEN_CREATE_EVENT,
  OPEN_DUPLICATE_EVENT,
  OPEN_EDIT_EVENT,
} from "../../../CreateEvent/createEventEvents";

const IS_MAC = /mac|iphone|ipad/i.test(
  navigator.userAgentData?.platform || navigator.platform || "",
);

// The same invite can sit in two connected accounts' calendars under one id.
export const getSelectionKey = (event) => `${event.accountId || ""}:${event.id}`;

// What the delete goes through (see deleteSelectedEvents): Google and Outlook
// events. Zoom meetings are read-only here.
export const isSelectableEvent = (event) =>
  (event.provider === "google" || event.provider === "outlook") &&
  event.status !== "cancelled";

// When a macOS Ctrl-click last toggled through `contextmenu` (see below).
let lastContextMenuToggle = -Infinity;

// Cmd-click or Ctrl-click toggles an event in or out of the selection instead
// of opening it. On macOS Ctrl-click is the right-click gesture, so it usually
// arrives as `contextmenu` — and a click may or may not follow it, which then
// mustn't toggle a second time. Any other right-click goes to `onMenu`.
export const getSelectableClickHandlers = (onToggle, onClick, onMenu) => ({
  onClick: (e) => {
    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      const isContextMenuFollowUp =
        e.ctrlKey && e.timeStamp - lastContextMenuToggle < 1000;
      if (!isContextMenuFollowUp) onToggle();
      return;
    }
    onClick?.(e);
  },
  onContextMenu: (e) => {
    if (!IS_MAC || !e.ctrlKey) {
      onMenu?.(e);
      return;
    }
    e.preventDefault();
    lastContextMenuToggle = e.timeStamp;
    onToggle();
  },
});

// How long the "can't be deleted" notice stays up.
const NOTICE_MS = 3000;

const isEditable = (element) =>
  element?.closest?.("input, textarea, select, [contenteditable='true']");

// Events picked on the day timeline to delete together. Delete/Backspace asks
// to delete them, Escape lets go of them. Keys only count while the user is
// on the list (focus on the page or inside `scopeRef`), so typing in a sheet
// or popup never deletes anything. Trying to pick a Zoom meeting (which can't
// be deleted here) raises a short `notice` saying so instead.
export default function useEventSelection({ eventList, dayKey, scopeRef }) {
  const [keys, setKeys] = useState(() => new Set());
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  // { key, id }: the message to show; a new id for every attempt, so trying
  // again restarts its timer.
  const [notice, setNotice] = useState(null);

  // Items that have since gone (deleted, or refreshed away) drop out.
  const selectedEvents = eventList.filter((event) => keys.has(getSelectionKey(event)));
  const count = selectedEvents.length;

  const clear = useCallback(() => {
    setKeys((current) => (current.size ? new Set() : current));
  }, []);

  const toggle = useCallback((event) => {
    if (!isSelectableEvent(event)) {
      if (event.provider === "zoom") {
        setNotice({ key: "zoomMeetingCantBeDeleted", id: Date.now() });
      }
      return;
    }
    const key = getSelectionKey(event);
    setKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const isSelected = (event) => keys.has(getSelectionKey(event));

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // A selection belongs to the day it was made on.
  useEffect(() => {
    clear();
    setIsConfirmOpen(false);
  }, [dayKey, clear]);

  // Opening the create/edit sheet starts something else.
  useEffect(() => {
    window.addEventListener(OPEN_CREATE_EVENT, clear);
    window.addEventListener(OPEN_EDIT_EVENT, clear);
    window.addEventListener(OPEN_DUPLICATE_EVENT, clear);
    return () => {
      window.removeEventListener(OPEN_CREATE_EVENT, clear);
      window.removeEventListener(OPEN_EDIT_EVENT, clear);
      window.removeEventListener(OPEN_DUPLICATE_EVENT, clear);
    };
  }, [clear]);

  useEffect(() => {
    if (!count) return undefined;

    const onKeyDown = (e) => {
      if (isConfirmOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          setIsConfirmOpen(false);
        }
        return;
      }
      const target = e.target;
      const scope = scopeRef.current?.closest(".overflow-auto") ?? scopeRef.current;
      const isOnList =
        target === document.body || Boolean(scope?.contains(target));
      if (!isOnList || isEditable(target)) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setIsConfirmOpen(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        clear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [count, isConfirmOpen, scopeRef, clear]);

  return {
    selectedEvents,
    count,
    isSelected,
    toggle,
    clear,
    isConfirmOpen,
    setIsConfirmOpen,
    notice,
  };
}
