import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { useSelector } from "react-redux";

import { AccentColorContext } from "../../App";
import CheckedRoundedIcon from "../../assets/icons/CheckedRoundedIcon";
import SparkleIcon from "../../assets/icons/SparkleIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import useReminderNotificationsEnabled from "../../hooks/useReminderNotificationsEnabled";
import useTimelinePrefs from "../../hooks/useTimelinePrefs";
import { useTranslation } from "../../i18n";
import { selectAllTasks } from "../../store/selectors";
import { AI_SETTINGS_CHANGE_EVENT, getAiSettings, isAiConfigured } from "../../store/services/ai/aiSettings";
import { requestPlan } from "../../store/services/ai/askModel";
import { getProvider } from "../../store/services/ai/providers";
import { normalizePlan } from "../../store/services/ai/askPlan";
import { buildContext, buildMessages, SYSTEM_PROMPT } from "../../store/services/ai/askPrompt";
import { getStorageValue, LAST_SELECTED_CALENDAR_KEY } from "../../store/services/storage";
import { getSystemTimeZone } from "../../utils/timeFormat";
import { buildCalendarAccounts } from "../CreateEvent/calendarAccounts";
import { OPEN_CREATE_EVENT, OPEN_EDIT_EVENT } from "../CreateEvent/createEventEvents";
import { fill } from "../CreateEvent/repeatLabels";
import { LAST_TARGET_KEY } from "../Tasks/sheet/taskForm";
import useTaskTargets from "../Tasks/useTaskTargets";
import AskSheet from "./AskSheet";
import { countText } from "./AskParts";
import { OPEN_ASK, SYNC_NOW } from "./askEvents";
import { goToDate } from "./logic/askActions";
import { applyChangesToForm } from "./logic/askForms";
import {
  applyGuestEmail,
  applySlot,
  buildCreateItem,
  buildEventRowsItem,
  contactsFromEvents,
  resolveStep,
  taskItem,
} from "./logic/askResolve";
import { runItem } from "./logic/askRun";
import { clearEventCache } from "./logic/askTargets";

// Ask: one sentence in, a reviewed action out. Owns the session — turns,
// the undo stack, what "it" refers to — and hands each request to the model
// (askClaude), each plan step to the resolver (askResolve), and each
// confirmed item to the runner (askRun).

const RECENT_KEY = "ask_recent";
const TOAST_MS = 6000;
// A conversation picks up where it left off when Ask is reopened (after an
// action closed it, or a trip to Search), unless it's been idle this long.
const STALE_MS = 30 * 60 * 1000;
const HISTORY_TURNS = 3;

const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
  } catch {
    return [];
  }
};
const saveRecent = (text) => {
  try {
    const next = [text, ...readRecent().filter((item) => item !== text)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — recents are a convenience */
  }
};

let turnCounter = 0;

const isMutating = (item) => !["answer", "search", "go_to_date", "open_tab", "open_settings", "open_event", "join_meeting", "copy_link", "open_in_provider"].includes(item.op);

const AskToast = ({ toast, onDone, onUndo, onReopen }) => {
  const { t } = useTranslation();
  useEffect(() => {
    const timer = setTimeout(onDone, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, onDone]);
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-4 z-50 flex justify-center">
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-gray-900/90 py-1.5 pl-3 pr-1.5 text-[13px] font-medium text-white shadow-lg backdrop-blur dark:bg-slate-100/95 dark:text-slate-900"
      >
        {toast.tone === "error" ? (
          <WarningIcon width={16} height={16} className="shrink-0 text-amber-400 dark:text-amber-600" />
        ) : (
          <CheckedRoundedIcon width={16} height={16} className="shrink-0 text-green-400 dark:text-green-600" />
        )}
        <span className="min-w-0 truncate">{toast.text}</span>
        {toast.undo && (
          <button type="button" onClick={onUndo} className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 font-semibold dark:bg-slate-900/10">
            {t("askUndo")}
          </button>
        )}
        <button
          type="button"
          onClick={onReopen}
          title={t("askBackToChat")}
          className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-blue-200 dark:bg-slate-900/10 dark:text-blue-700"
        >
          <SparkleIcon width={12} height={12} aria-hidden="true" />
          {t("askBackToChat")}
        </button>
      </motion.div>
    </div>
  );
};

const AskHost = ({ onOpenSearch, onOpenSettings, onOpenEvent, onShowMain, setTabActive }) => {
  const { t, language } = useTranslation();
  const { accentColor, setAccentColor } = useContext(AccentColorContext);
  const googleAccounts = useSelector((state) => state.accounts.google);
  const outlookAccounts = useSelector((state) => state.accounts.outlook);
  const calendarState = useSelector((state) => state.calendar);
  const confirmedEventList = useSelector((state) => state.events.confirmedEventList);
  const allTasks = useSelector(selectAllTasks);
  const taskTargets = useTaskTargets();
  const reminderPopups = useReminderNotificationsEnabled();
  const timelinePrefs = useTimelinePrefs();

  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [selection, setSelection] = useState([]);
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [recent, setRecent] = useState(readRecent);

  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const previousRef = useRef({ events: [], tasks: [] });
  const journalRef = useRef([]);
  const abortRef = useRef(null);
  const preferredCalendarRef = useRef(null);
  const lastActivityRef = useRef(0);
  // Text to send as soon as Ask is open and its settings have loaded (from
  // the right-click menu or the address bar — see usePendingAppRequest).
  const pendingTextRef = useRef(null);

  const calendarAccounts = useMemo(
    () => buildCalendarAccounts(googleAccounts, outlookAccounts),
    [googleAccounts, outlookAccounts],
  );
  const contacts = useMemo(() => contactsFromEvents(confirmedEventList), [confirmedEventList]);

  useEffect(() => {
    getAiSettings().then(setSettings);
    const onChange = (event) => setSettings(event.detail);
    window.addEventListener(AI_SETTINGS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(AI_SETTINGS_CHANGE_EVENT, onChange);
  }, []);

  const resetChat = useCallback(() => {
    abortRef.current?.abort();
    setTurns([]);
    setPinned(null);
    setSelection([]);
    setBusy(false);
    previousRef.current = { events: [], tasks: [] };
    lastActivityRef.current = 0;
  }, []);

  // Reopening continues the conversation; opening from an event or a
  // selection pins it into that same conversation.
  const open = useCallback(
    async (detail = {}) => {
      preferredCalendarRef.current = await getStorageValue(LAST_SELECTED_CALENDAR_KEY, null);
      if (Date.now() - lastActivityRef.current > STALE_MS) resetChat();
      if (detail.pinned) {
        setPinned(detail.pinned);
        setSelection([]);
      } else if (detail.selection?.length) {
        setSelection(detail.selection);
        setPinned(null);
      }
      if (detail.text) pendingTextRef.current = detail.text;
      setRecent(readRecent());
      setIsOpen(true);
    },
    [resetChat],
  );

  const close = useCallback(() => {
    abortRef.current?.abort();
    setIsOpen(false);
    setBusy(false);
    clearEventCache();
  }, []);

  useEffect(() => {
    const onOpen = (event) => open(event.detail || {});
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        if (isOpen) close();
        else open();
      }
    };
    window.addEventListener(OPEN_ASK, onOpen);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_ASK, onOpen);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close, isOpen]);

  const updateTurn = (id, patch) =>
    setTurns((current) => current.map((turn) => (turn.id === id ? { ...turn, ...(typeof patch === "function" ? patch(turn) : patch) } : turn)));
  const updateItem = (turnId, itemId, patch) =>
    updateTurn(turnId, (turn) => ({
      items: turn.items.map((item) => (item.id === itemId ? { ...item, ...(typeof patch === "function" ? patch(item) : patch) } : item)),
    }));
  const turnOf = (itemId) => turnsRef.current.find((turn) => turn.items?.some((item) => item.id === itemId));

  const resolveContext = () => {
    let preferredTaskTarget = null;
    try {
      preferredTaskTarget = JSON.parse(localStorage.getItem(LAST_TARGET_KEY));
    } catch {
      preferredTaskTarget = null;
    }
    return {
      now: dayjs(),
      calendarAccounts,
      preferredCalendar: preferredCalendarRef.current,
      contacts,
      taskTargets,
      preferredTaskTarget,
      allTasks,
      pinned,
      selection,
      previous: previousRef.current.events,
      previousTasks: previousRef.current.tasks,
      workingHours: timelinePrefs.workingHours?.enabled === false ? { start: 9, end: 17 } : timelinePrefs.workingHours,
    };
  };

  const app = {
    calendarAccounts,
    settingsContext: { accentColor, setAccentColor, reminderPopups },
    openSearch: (query) => {
      close();
      onOpenSearch(query);
    },
    openEvent: (event) => {
      close();
      onOpenEvent(event);
    },
    openSettings: () => {
      close();
      onOpenSettings("Appearance");
    },
    setTab: setTabActive,
    syncNow: () => window.dispatchEvent(new CustomEvent(SYNC_NOW)),
  };

  const summarize = (items, failedCount) => {
    const ran = items.filter((item) => item.result === "done");
    if (failedCount) return fill(t("askSomeFailed"), { n: failedCount });
    if (ran.length !== 1) return countText(t, "askDidOne", "askDidN", ran.length);
    const item = ran[0];
    const rows = (item.rows || []).filter((row) => row.ok && row.selected).length;
    switch (item.op) {
      case "create_event":
        return fill(t("askAdded"), { title: item.form.title });
      case "edit_event":
      case "move_event":
        return rows > 1 ? countText(t, "askChangedOne", "askChangedN", rows) : fill(t("askUpdated"), { title: item.rows.find((row) => row.selected)?.event.summary || "" });
      case "duplicate_event":
        return t("askCopied");
      case "delete_event":
        return countText(t, "askDeletedOne", "askDeletedN", rows + item.rows.filter((row) => row.declineInstead).length);
      case "rsvp":
        return countText(t, "askRepliedOne", "askRepliedN", rows);
      case "create_task":
        return fill(t("askTaskAdded"), { title: item.form.title });
      case "complete_task":
        return t("askTaskDone");
      case "set_setting":
        return t("askSettingSaved");
      case "toggle_calendar":
        return item.step.calendar.visible ? fill(t("askCalendarShown"), { name: item.calendar.summary }) : fill(t("askCalendarHidden"), { name: item.calendar.summary });
      case "copy_link":
        return t("linkCopied");
      default:
        return t("askDone");
    }
  };

  const runTurn = async (turnId) => {
    const turn = turnsRef.current.find((entry) => entry.id === turnId);
    if (!turn) return;
    setBusy(true);
    updateTurn(turnId, { status: "running" });
    const undos = [];
    let failedCount = 0;
    let date = null;
    let closes = false;
    const events = [];
    const tasks = [];
    const finished = [];

    for (const item of turn.items) {
      if (item.status !== "ready") {
        finished.push(item);
        continue;
      }
      updateItem(turnId, item.id, { result: "running" });
      try {
        const result = await runItem(item, app);
        const failed = result.failed?.length || 0;
        failedCount += failed;
        if (result.undo) undos.push(result.undo);
        if (result.closes) closes = true;
        if (result.date && isMutating(item)) date = date || result.date;
        events.push(...(result.events || []));
        tasks.push(...(result.tasks || []));
        const error = failed ? fill(t("askRowsFailed"), { n: failed, reason: result.failed[0].error?.response?.data?.error?.message || "" }) : null;
        const patch = { result: failed ? "failed" : "done", error };
        updateItem(turnId, item.id, patch);
        finished.push({ ...item, ...patch });
      } catch (error) {
        console.log("Ask could not run an item:", error);
        failedCount += 1;
        const patch = { result: "failed", error: error.askReason ? t(error.askReason) : error?.response?.data?.error?.message || t("askErrorServer") };
        updateItem(turnId, item.id, patch);
        finished.push({ ...item, ...patch });
      }
    }

    const undo = undos.length
      ? async () => {
          for (const fn of [...undos].reverse()) await fn();
        }
      : null;
    const summary = summarize(finished, failedCount);
    if (undo) journalRef.current.push({ undo, summary });
    if (events.length || tasks.length) previousRef.current = { events, tasks };
    updateTurn(turnId, { status: "done", summary, undo, failedCount });
    lastActivityRef.current = Date.now();
    setBusy(false);

    if (!failedCount && (closes || finished.some((item) => item.result === "done" && isMutating(item)))) {
      if (!closes) {
        close();
        if (date) {
          goToDate(date);
          setTabActive?.("Meetings");
        }
        if (finished.some((item) => ["create_task", "complete_task", "reopen_task", "edit_task"].includes(item.op))) setTabActive?.("Tasks");
      }
      setToast({ id: Date.now(), text: summary, undo });
    }
  };

  const undoLast = async (entry) => {
    const target = entry || journalRef.current.pop();
    if (!target) return false;
    journalRef.current = journalRef.current.filter((item) => item !== target);
    try {
      await target.undo();
      setToast({ id: Date.now(), text: t("askUndone") });
    } catch (error) {
      console.log("Ask undo failed:", error);
      setToast({ id: Date.now(), text: t("askUndoFailed"), tone: "error" });
    }
    return true;
  };

  const submit = async (text) => {
    if (!text.trim() || busy || !isAiConfigured(settings)) return;
    saveRecent(text);
    lastActivityRef.current = Date.now();
    turnCounter += 1;
    const id = `turn-${turnCounter}`;
    const history = turnsRef.current.filter((turn) => turn.rawPlan).slice(-HISTORY_TURNS).map((turn) => ({ request: turn.request, plan: turn.rawPlan }));
    setTurns((current) => [...current, { id, request: text, status: "thinking" }]);
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const context = buildContext({
        now: new Date(),
        timeZone: getSystemTimeZone(),
        language,
        selectedDate: dayjs(new Date(calendarState.year, calendarState.month, calendarState.date)).format("YYYY-MM-DD"),
        pinned: Boolean(pinned),
        selectionCount: selection.length,
        hasPrevious: Boolean(previousRef.current.events.length || previousRef.current.tasks.length),
      });
      const raw = await requestPlan({
        settings,
        system: SYSTEM_PROMPT,
        messages: buildMessages({ request: text, context, history }),
        signal: controller.signal,
        language,
      });
      const plan = normalizePlan(raw);
      updateTurn(id, { status: "resolving", plan, rawPlan: raw });

      if (!plan.steps.length) {
        updateTurn(id, { status: plan.clarify ? "clarify" : "unclear" });
        setBusy(false);
        return;
      }
      if (plan.steps.length === 1 && plan.steps[0].op === "undo") {
        const undone = await undoLast();
        updateTurn(id, { status: "done", items: [], summary: undone ? t("askUndone") : t("askNothingToUndo") });
        setBusy(false);
        return;
      }

      const ctx = resolveContext();
      const items = [];
      for (const step of plan.steps) items.push(await resolveStep(step, ctx));
      if (controller.signal.aborted) return;
      updateTurn(id, { status: "review", items });
      setBusy(false);

      const runnable = items.filter((item) => item.status === "ready");
      const autoRun =
        runnable.length > 0 &&
        runnable.every((item) => item.tier === "run") &&
        items.every((item) => item.status === "ready" || item.status === "answer");
      if (autoRun) {
        turnsRef.current = turnsRef.current.map((turn) => (turn.id === id ? { ...turn, status: "review", items } : turn));
        await runTurn(id);
      }
    } catch (error) {
      if (error.code === "aborted") {
        setTurns((current) => current.filter((turn) => turn.id !== id));
      } else {
        console.log("Ask failed:", error);
        updateTurn(id, { status: "error", error: error.code || "server" });
      }
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !settings || busy || !pendingTextRef.current) return;
    const text = pendingTextRef.current;
    pendingTextRef.current = null;
    submit(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, settings, busy]);

  // --- Choices on the cards ---------------------------------------------------

  const replaceItem = async (item, build) => {
    const turn = turnOf(item.id);
    if (!turn) return;
    const next = await build(resolveContext());
    updateTurn(turn.id, (current) => ({ items: current.items.map((entry) => (entry.id === item.id ? { ...next, id: item.id } : entry)) }));
  };

  const actions = {
    run: () => {
      const last = turnsRef.current[turnsRef.current.length - 1];
      if (last) runTurn(last.id);
    },
    cancelTurn: () => {
      const last = turnsRef.current[turnsRef.current.length - 1];
      if (last) updateTurn(last.id, { status: "cancelled" });
    },
    followUp: (text) => submit(text),
    search: (words) => app.openSearch(words),
    openEvent: (event) => app.openEvent(event),
    openAiSettings: () => {
      close();
      onOpenSettings("Integrations");
    },
    undo: (turn) => {
      const entry = journalRef.current.find((item) => item.undo === turn.undo);
      if (entry) {
        undoLast(entry);
        updateTurn(turn.id, { undo: null, summary: t("askUndone") });
      }
    },
    chooseEvent: (item, event) =>
      replaceItem(item, (ctx) =>
        item.op === "answer"
          ? resolveStep({ ...item.step, target: { ...item.step.target, kind: "pinned" } }, { ...ctx, pinned: event })
          : buildEventRowsItem(item.step, ctx, [event], { mode: "single" }),
      ),
    chooseTask: (item, task) => replaceItem(item, (ctx) => taskItem(item.step, ctx, [task])),
    chooseCalendar: (item, account, calendar) =>
      replaceItem(item, (ctx) =>
        item.op === "toggle_calendar"
          ? { ...item, status: "ready", account, calendar, pickKind: null }
          : buildCreateItem(item.step, ctx, { account, calendar }),
      ),
    chooseSlot: (item, slot) => updateItem(turnOf(item.id).id, item.id, (current) => applySlot(current, slot)),
    guestEmail: (item, who, email) => updateItem(turnOf(item.id).id, item.id, (current) => applyGuestEmail(current, who, email)),
    toggleRow: (item, key, checked) =>
      updateItem(turnOf(item.id).id, item.id, (current) => ({
        rows: current.rows.map((row) => (row.ok && (key === null || row.key === key) ? { ...row, selected: checked, declineInstead: checked ? false : row.declineInstead } : row)),
      })),
    declineInstead: (item, key) =>
      updateItem(turnOf(item.id).id, item.id, (current) => ({
        rows: current.rows.map((row) => (row.key === key ? { ...row, declineInstead: !row.declineInstead, selected: false } : row)),
      })),
    setScope: (item, scope) => updateItem(turnOf(item.id).id, item.id, (current) => ({ scope: { ...current.scope, value: scope } })),
    setRsvp: (item, response) => updateItem(turnOf(item.id).id, item.id, (current) => ({ step: { ...current.step, rsvp: response } })),
  };

  // The create/edit sheet lives on the main screen: get back there first
  // (Ask may be open over Search or Settings), then open it once mounted.
  const showSheet = useCallback(
    (event) => {
      onShowMain?.();
      setTimeout(() => window.dispatchEvent(event), 80);
    },
    [onShowMain],
  );

  // --- The footer's one button --------------------------------------------------

  const lastTurn = turns[turns.length - 1];
  const action = useMemo(() => {
    if (!lastTurn || !["review", "running"].includes(lastTurn.status) || !lastTurn.items) return null;
    const pending = lastTurn.items.filter((item) => item.status === "pick");
    const runnable = lastTurn.items.filter(
      (item) =>
        item.status === "ready" &&
        (!item.rows || item.rows.some((row) => (row.ok && row.selected) || row.declineInstead)) &&
        (!item.taskRows || item.taskRows.some((row) => row.selected)),
    );
    if (!runnable.length && !pending.length) return null;
    const running = lastTurn.status === "running";
    const danger = runnable.some((item) => item.op === "delete_event" || item.op === "delete_task");
    let label;
    if (pending.length) label = t("askChooseFirst");
    else if (runnable.length > 1) label = fill(t("askDoAll"), { n: runnable.length });
    else label = actionLabel(runnable[0], t);

    const single = lastTurn.items.length === 1 ? lastTurn.items[0] : null;
    let editDetails = null;
    if (single?.op === "create_event" && single.form) {
      editDetails = () => {
        close();
        showSheet(new CustomEvent(OPEN_CREATE_EVENT, { detail: { seedForm: single.form } }));
      };
    } else if ((single?.op === "edit_event" || single?.op === "move_event") && single.rows?.length === 1 && single.rows[0].ok) {
      const row = single.rows[0];
      editDetails = () => {
        close();
        showSheet(
          new CustomEvent(OPEN_EDIT_EVENT, {
            detail: {
              event: row.event,
              prepareForm: (form) => applyChangesToForm(form, single.step.changes, { newTimes: row.newTimes, addGuests: single.addGuests }),
            },
          }),
        );
      };
    }
    return { label: running ? t("askWorking") : label, danger, disabled: running || pending.length > 0 || !runnable.length, running, editDetails };
  }, [lastTurn, t, close, showSheet]);

  return (
    <>
      <AskSheet
        isOpen={isOpen}
        onClose={close}
        configured={isAiConfigured(settings)}
        provider={settings ? getProvider(settings.provider) : null}
        turns={turns}
        busy={busy}
        pinned={pinned}
        selection={selection}
        recent={recent}
        action={action}
        actions={actions}
        onSubmit={submit}
        onStop={() => abortRef.current?.abort()}
        onUnpin={() => {
          setPinned(null);
          setSelection([]);
        }}
        onNewChat={resetChat}
      />
      {document.querySelector(".app") &&
        createPortal(
          <AnimatePresence>
            {toast && (
              <AskToast
                key={toast.id}
                toast={toast}
                onDone={() => setToast(null)}
                onReopen={() => {
                  setToast(null);
                  open();
                }}
                onUndo={() => {
                  const entry = journalRef.current.find((item) => item.undo === toast.undo);
                  setToast(null);
                  undoLast(entry);
                }}
              />
            )}
          </AnimatePresence>,
          document.querySelector(".app"),
        )}
    </>
  );
};

const actionLabel = (item, t) => {
  const rows = (item.rows || []).filter((row) => row.ok && row.selected).length;
  const declines = (item.rows || []).filter((row) => row.declineInstead).length;
  switch (item.op) {
    case "create_event":
      return item.form.guests.length ? t("askAddAndInvite") : t("askAddEvent");
    case "edit_event":
    case "move_event":
      if (rows > 1) return fill(t("askChangeN"), { n: rows });
      return item.tier === "confirm" ? t("askSaveAndNotify") : t("askSaveChanges");
    case "duplicate_event":
      return t("askAddCopy");
    case "delete_event":
      if (!rows && declines) return countText(t, "askDeclineOne", "askDeclineN", declines);
      return countText(t, "askDeleteOne", "askDeleteN", rows);
    case "rsvp":
      return rows > 1 ? fill(t("askSendNReplies"), { n: rows }) : t("askSendReply");
    case "join_meeting":
      return t("askJoinNow");
    case "open_event":
      return t("details");
    case "copy_link":
      return t("copyLink");
    case "create_task":
      return t("askAddTask");
    case "edit_task":
      return t("askSaveTask");
    case "complete_task":
      return t("askMarkDone");
    case "reopen_task":
      return t("askMarkNotDone");
    case "delete_task":
      return t("askDeleteTask");
    default:
      return t("askApply");
  }
};

export default AskHost;
