import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion, useDragControls } from "framer-motion";

import SparkleIcon from "../../assets/icons/SparkleIcon";
import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../i18n";
import useAccentClasses from "../common/useAccentClasses";
import { fill } from "../CreateEvent/repeatLabels";
import { CloseButton } from "../CreateEvent/parts/ui";
import { DISMISS_DRAG_PX, PANEL_CLASS, PANEL_ENTER, PANEL_TRANSITION } from "../CreateEvent/parts/SheetFrame";
import {
  AnswerCard,
  BlockedCard,
  CreateCard,
  EventRowsCard,
  NoneCard,
  PickCalendarCard,
  PickEventCard,
  PickTaskCard,
  TaskCard,
} from "./AskCards";
import { Card, Chip, EventLine, Label, Note } from "./AskParts";

// The Ask sheet: same floating frame as Create Event. A conversation of
// turns (request → cards), a composer at the bottom, and one action button
// for the latest turn that has something to run.

const SendIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

const Thinking = ({ stage }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-[13px] text-gray-600 dark:text-slate-300">
        <SpinnerIcon width={14} height={14} className="animate-spin text-blue-500" aria-hidden="true" />
        {t(stage === "resolving" ? "askLookingUp" : "askReading")}
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-slate-700/60 dark:bg-slate-800/60">
        {[70, 92, 55].map((width) => (
          <span key={width} className="h-2.5 animate-pulse rounded bg-gray-200 dark:bg-slate-700" style={{ width: `${width}%` }} />
        ))}
      </div>
    </div>
  );
};

const ERROR_KEYS = {
  auth: "askErrorAuth",
  rate: "askErrorRate",
  offline: "askErrorOffline",
  refusal: "askErrorRefusal",
  invalid: "askErrorUnclear",
  server: "askErrorServer",
  nano_unavailable: "askErrorNanoUnavailable",
  too_long: "askErrorTooLong",
  quota: "askErrorQuota",
  signin: "askErrorSignIn",
};

const ItemCard = ({ item, actions, disabled }) => {
  if (item.status === "pick" && item.pickKind === "event") return <PickEventCard item={item} onChoose={(event) => actions.chooseEvent(item, event)} onSearch={actions.search} disabled={disabled} />;
  if (item.status === "pick" && item.pickKind === "task") return <PickTaskCard item={item} onChoose={(task) => actions.chooseTask(item, task)} disabled={disabled} />;
  if (item.status === "pick" && item.pickKind === "calendar") return <PickCalendarCard item={item} onChoose={(account, calendar) => actions.chooseCalendar(item, account, calendar)} disabled={disabled} />;
  if (item.status === "none") return <NoneCard item={item} onChoose={(event) => actions.chooseEvent(item, event)} onSearch={actions.search} disabled={disabled} />;
  if (item.status === "blocked") return <BlockedCard item={item} onFollowUp={actions.followUp} />;
  if (item.status === "answer") return <AnswerCard item={item} onOpenEvent={actions.openEvent} onFollowUp={actions.followUp} />;
  if (item.op === "create_event") {
    return (
      <CreateCard
        item={item}
        onSlot={(slot) => actions.chooseSlot(item, slot)}
        onGuestEmail={(who, email) => actions.guestEmail(item, who, email)}
        disabled={disabled}
      />
    );
  }
  if (item.rows) {
    return (
      <EventRowsCard
        item={item}
        disabled={disabled}
        onToggleRow={(key, checked) => actions.toggleRow(item, key, checked)}
        onDeclineInstead={(key) => actions.declineInstead(item, key)}
        onScope={(scope) => actions.setScope(item, scope)}
        onRsvp={(response) => actions.setRsvp(item, response)}
      />
    );
  }
  if (item.op === "create_task" || item.taskRows) return <TaskCard item={item} />;
  return null;
};

const ItemStatus = ({ item }) => {
  const { t } = useTranslation();
  if (item.result === "running") {
    return (
      <span className="inline-flex items-center gap-1 text-[11.5px] text-gray-500 dark:text-slate-400">
        <SpinnerIcon width={11} height={11} className="animate-spin" aria-hidden="true" />
        {t("askWorking")}
      </span>
    );
  }
  if (item.result === "done") return <span className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">{t("askDone")}</span>;
  if (item.result === "failed") return <span className="text-[11.5px] font-semibold text-red-700 dark:text-red-300">{t("askFailed")}</span>;
  return null;
};

const Turn = ({ turn, actions, isLast, busy }) => {
  const { t } = useTranslation();
  const disabled = busy || !isLast || ["running", "done"].includes(turn.status);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="max-w-[86%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-gray-100 px-3 py-2 text-[13px] text-gray-900 dark:bg-slate-800 dark:text-slate-50">
        {turn.request}
      </div>
      {(turn.status === "thinking" || turn.status === "resolving") && <Thinking stage={turn.status} />}
      {turn.status === "error" && (
        <Note tone="bad" action={["auth", "nano_unavailable"].includes(turn.error) ? <button type="button" onClick={actions.openAiSettings} className="font-semibold underline">{t("askOpenAiSettings")}</button> : null}>
          {t(ERROR_KEYS[turn.error] || "askErrorServer")}
        </Note>
      )}
      {turn.status === "clarify" && (
        <Card>
          <p className="text-[13px] text-gray-800 dark:text-slate-100">{turn.plan.clarify.question}</p>
          <div className="flex flex-wrap gap-1.5">
            {turn.plan.clarify.options.map((option) => (
              <Chip key={option} onClick={() => actions.followUp(option)} disabled={!isLast || busy}>
                {option}
              </Chip>
            ))}
          </div>
        </Card>
      )}
      {turn.status === "unclear" && (
        <Card>
          <p className="text-[13px] text-gray-800 dark:text-slate-100">{t("askUnclear")}</p>
          <div className="flex flex-wrap gap-1.5">
            {["askExampleCreate", "askExampleMove", "askExampleFind"].map((key) => (
              <Chip key={key} onClick={() => actions.followUp(t(key))} disabled={!isLast || busy}>
                {t(key)}
              </Chip>
            ))}
          </div>
        </Card>
      )}
      {turn.items?.map((item, index) => (
        <div key={item.id} className="flex flex-col gap-1">
          {turn.items.length > 1 && (
            <div className="flex items-center justify-between px-1">
              <Label>{fill(t("askStepN"), { n: index + 1 })}</Label>
              <ItemStatus item={item} />
            </div>
          )}
          <ItemCard item={item} actions={actions} disabled={disabled} />
          {item.error && <Note tone="bad">{item.error}</Note>}
        </div>
      ))}
      {turn.plan?.assumptions?.length > 0 && turn.items?.length > 0 && (
        <p className="px-1 text-[11.5px] text-gray-500 dark:text-slate-400">{turn.plan.assumptions.join(" · ")}</p>
      )}
      {turn.status === "done" && turn.summary && (
        <Note tone={turn.failedCount ? "warn" : "ok"} action={turn.undo ? <button type="button" onClick={() => actions.undo(turn)} className="font-semibold underline">{t("askUndo")}</button> : null}>
          {turn.summary}
        </Note>
      )}
    </div>
  );
};

const EmptyState = ({ pinned, selection, onUnpin, onSuggestion, recent, provider }) => {
  const { t } = useTranslation();
  const suggestions = pinned
    ? ["askTryMoveTomorrow", "askTryShorter", "askTryInvite", "askTryWhoComing", "askTryDeleteIt"]
    : selection.length
      ? ["askTryMoveThem", "askTryDeclineThem", "askTryDeleteThem"]
      : ["askTryNext", "askTryFindTime", "askTryShareFree", "askTryMoveStandup", "askTryClearFriday", "askTryTasksDue"];
  return (
    <div className="flex flex-col gap-3">
      {pinned && (
        <Card tone="accent">
          <EventLine event={pinned} right={<Chip onClick={onUnpin}>{t("askUnpin")}</Chip>} />
        </Card>
      )}
      {selection.length > 0 && <Note tone="info">{fill(t("askSelectionPinned"), { n: selection.length })}</Note>}
      <Label>{t("askTry")}</Label>
      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((key) => (
          <Chip key={key} onClick={() => onSuggestion(t(key))}>
            <SparkleIcon width={12} height={12} className="text-blue-500" aria-hidden="true" />
            {t(key)}
          </Chip>
        ))}
      </div>
      {recent.length > 0 && (
        <>
          <Label>{t("recentSearches")}</Label>
          <div className="flex flex-col">
            {recent.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => onSuggestion(text)}
                className="truncate rounded-lg px-2 py-1.5 text-left text-[12.5px] text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {text}
              </button>
            ))}
          </div>
        </>
      )}
      <Note tone="plain">
        {provider?.onDevice ? t("askPrivacyNano") : fill(t("askPrivacyProvider"), { provider: provider?.privacyName || provider?.name || "AI" })}
      </Note>
    </div>
  );
};

const SetupState = ({ onOpenSettings }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  return (
    <Card className="mt-4 items-center text-center">
      <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${accent.soft}`}>
        <SparkleIcon width={20} height={20} aria-hidden="true" />
      </span>
      <b className="text-[15px] text-gray-900 dark:text-slate-50">{t("askSetupTitle")}</b>
      <p className="text-[12.5px] text-gray-500 dark:text-slate-400">{t("askSetupBody")}</p>
      <button type="button" onClick={onOpenSettings} className={`h-9 w-full rounded-lg text-[13px] font-semibold ${accent.solid}`}>
        {t("askOpenAiSettings")}
      </button>
    </Card>
  );
};

const Composer = ({ onSubmit, disabled, placeholder, autoFocus, busy, onStop }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [text, setText] = useState("");
  const ref = useRef(null);
  // preventScroll: the sheet is still sliding up from below the panel when
  // this runs, and a plain focus() scrolls the whole app to reveal it.
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const send = () => {
    if (!text.trim() || disabled) return;
    onSubmit(text.trim());
    setText("");
  };

  return (
    <div className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-white py-1.5 pl-3 pr-1.5 focus-within:border-blue-400 dark:border-slate-600 dark:bg-slate-900">
      <textarea
        ref={ref}
        rows={1}
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        aria-label={t("askInputLabel")}
        className="max-h-24 min-h-[30px] flex-1 resize-none bg-transparent py-1.5 text-[13px] text-gray-900 outline-none placeholder:text-gray-400 disabled:opacity-50 dark:text-slate-50 dark:placeholder:text-slate-500"
      />
      {busy ? (
        <button type="button" onClick={onStop} className="h-8 rounded-lg border border-gray-200 px-2.5 text-[12px] font-semibold text-gray-700 dark:border-slate-600 dark:text-slate-200">
          {t("askStop")}
        </button>
      ) : (
        <button
          type="button"
          onClick={send}
          disabled={!text.trim() || disabled}
          aria-label={t("askSend")}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition disabled:bg-gray-100 disabled:text-gray-400 dark:disabled:bg-slate-800 ${accent.solid} ${accent.focus}`}
        >
          <SendIcon width={15} height={15} />
        </button>
      )}
    </div>
  );
};

const ActionFooter = ({ action, onRun, onEditDetails, onCancel }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  if (!action) return null;
  return (
    <div className="flex gap-2">
      {onEditDetails ? (
        <button type="button" onClick={onEditDetails} className="h-9 flex-1 rounded-lg border border-gray-200 bg-white text-[13px] font-medium text-gray-900 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50">
          {t("askEditDetails")}
        </button>
      ) : (
        <button type="button" onClick={onCancel} className="h-9 flex-1 rounded-lg border border-gray-200 bg-white text-[13px] font-medium text-gray-900 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50">
          {t("cancel")}
        </button>
      )}
      <button
        type="button"
        onClick={onRun}
        disabled={action.disabled}
        className={`flex h-9 flex-[1.4] items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
          action.danger ? "bg-red-500 text-white hover:bg-red-600" : accent.solid
        } ${accent.focus}`}
      >
        {action.running && <SpinnerIcon width={14} height={14} className="animate-spin" aria-hidden="true" />}
        {action.label}
      </button>
    </div>
  );
};

const AskSheet = ({
  isOpen,
  onClose,
  configured,
  turns,
  busy,
  pinned,
  selection,
  recent,
  action,
  actions,
  onSubmit,
  onStop,
  onUnpin,
  onNewChat,
  provider,
}) => {
  const { t } = useTranslation();
  const bodyRef = useRef(null);
  const dragControls = useDragControls();
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
    // Belt and braces: nothing in Ask should leave the app panel scrolled.
    const app = document.querySelector(".app");
    if (app && app.scrollTop) app.scrollTop = 0;
  }, [turns]);

  const app = document.querySelector(".app");
  if (!app) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div key="ask" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0 z-30">
          <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t("askTitle")}
            initial={PANEL_ENTER}
            animate={{ y: 0 }}
            exit={PANEL_ENTER}
            transition={PANEL_TRANSITION}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > DISMISS_DRAG_PX) onClose();
            }}
            className={PANEL_CLASS}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
          >
            {/* Grab handle, as on the create sheet: drag it down to close. Only
                the handle starts the drag, so scrolling the chat never does. */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
            >
              <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
            </div>
            <header className="flex items-center gap-2 px-3.5 pb-2 pt-0.5">
              <SparkleIcon width={18} height={18} className="shrink-0 text-blue-500" aria-hidden="true" />
              {/* The provider sits under the title, not beside it, so "New chat"
                  never squeezes it down to "Ge…". */}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[16px] font-semibold leading-tight text-gray-900 dark:text-slate-50">{t("askTitle")}</h2>
                {configured && provider && (
                  <p className="truncate text-[11px] font-medium leading-tight text-gray-400 dark:text-slate-500">{provider.name}</p>
                )}
              </div>
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={onNewChat}
                  disabled={busy}
                  className="h-8 rounded-lg px-2.5 text-[12.5px] font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-40 dark:text-blue-300 dark:hover:bg-slate-800"
                >
                  {t("askNewChat")}
                </button>
              )}
              <CloseButton onClick={onClose} label={t("close")} />
            </header>
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-3 pt-1" tabIndex={-1}>
              {!configured ? (
                <SetupState onOpenSettings={actions.openAiSettings} />
              ) : turns.length === 0 ? (
                <EmptyState pinned={pinned} selection={selection} onUnpin={onUnpin} onSuggestion={onSubmit} recent={recent} provider={provider} />
              ) : (
                <div className="flex flex-col gap-4">
                  {turns.map((turn, index) => (
                    <Turn key={turn.id} turn={turn} actions={actions} isLast={index === turns.length - 1} busy={busy} />
                  ))}
                </div>
              )}
            </div>
            <footer className="flex shrink-0 flex-col gap-2 border-t border-gray-100 px-3 pb-3 pt-2.5 dark:border-slate-800">
              <ActionFooter action={action} onRun={actions.run} onEditDetails={action?.editDetails} onCancel={actions.cancelTurn} />
              {turns.length > 0 && (pinned || selection.length > 0) && (
                <span className="flex max-w-full items-center gap-1.5 self-start rounded-full bg-blue-50 py-1 pl-2.5 pr-1 text-[11.5px] font-medium text-blue-800 dark:bg-blue-500/10 dark:text-blue-200">
                  <SparkleIcon width={11} height={11} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {pinned
                      ? fill(t("askAboutPinned"), { title: pinned.summary || t("noTitle") })
                      : fill(t("askSelectedShort"), { n: selection.length })}
                  </span>
                  <button
                    type="button"
                    onClick={onUnpin}
                    aria-label={t("askUnpin")}
                    className="shrink-0 rounded-full px-1.5 leading-none hover:bg-blue-100 dark:hover:bg-slate-800"
                  >
                    ×
                  </button>
                </span>
              )}
              <Composer
                onSubmit={onSubmit}
                disabled={!configured || busy}
                busy={busy}
                onStop={onStop}
                autoFocus={isOpen && configured}
                placeholder={pinned ? fill(t("askPlaceholderPinned"), { title: pinned.summary || t("noTitle") }) : turns.length ? t("askPlaceholderFollowUp") : t("askPlaceholder")}
              />
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    app,
  );
};

export default AskSheet;
