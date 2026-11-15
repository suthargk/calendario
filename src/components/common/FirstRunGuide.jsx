import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import { useTranslation } from "../../i18n";
import { getStorageValue, setStorageValue } from "../../store/services/storage";
import { shortcutLabel } from "../../utils/platform";
import { openAsk } from "../AskAI/askEvents";
import { fill } from "../CreateEvent/repeatLabels";
import useAccentClasses from "./useAccentClasses";

// A three-step welcome after a new install's first sign-in: the day view,
// pinning the toolbar icon (people who don't pin it tend to forget it's
// there), and Ask's shortcut, last, since "Try it" opens Ask and ends the
// guide. The background marks a fresh install with
// FIRST_RUN_KEY = "pending" (background.js); finishing or skipping sets
// "done", so it shows once and never to people who installed before it.
export const FIRST_RUN_KEY = "first_run_guide";

const STEPS = ["day", "pin", "ask"];

const iconProps = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const DayIcon = () => (
  <svg {...iconProps}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M8 14h4" /></svg>
);
const SparkIcon = () => (
  <svg {...iconProps} fill="currentColor" stroke="none"><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" /></svg>
);
const PinIcon = () => (
  <svg {...iconProps}><path d="M9 4h6l-1 6 3 3H7l3-3z" /><path d="M12 13v7" /></svg>
);
// Chrome's Extensions (puzzle) button, as drawn in its toolbar.
const PuzzleIcon = () => (
  <svg {...iconProps} width={15} height={15}><path d="M10 4a2 2 0 014 0v2h4v4h-2a2 2 0 000 4h2v4h-4v-2a2 2 0 00-4 0v2H6v-4h2a2 2 0 000-4H6V6h4z" /></svg>
);
const CheckIcon = () => (
  <svg {...iconProps} width={16} height={16} strokeWidth={2.6}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

// Whether the toolbar icon is pinned: null when Chrome can't say (an older
// Chrome, or a dev tab). Follows changes live where Chrome reports them.
const usePinned = (active) => {
  const [pinned, setPinned] = useState(null);
  useEffect(() => {
    const action = typeof chrome !== "undefined" ? chrome.action : undefined;
    if (!active || !action?.getUserSettings) return undefined;
    let cancelled = false;
    action.getUserSettings().then((settings) => { if (!cancelled) setPinned(Boolean(settings?.isOnToolbar)); }).catch(() => {});
    const onChange = (change) => { if ("isOnToolbar" in change) setPinned(Boolean(change.isOnToolbar)); };
    action.onUserSettingsChanged?.addListener(onChange);
    return () => {
      cancelled = true;
      action.onUserSettingsChanged?.removeListener(onChange);
    };
  }, [active]);
  return pinned;
};

const FirstRunGuide = ({ ready }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState(0);
  const visible = pending && ready;
  const pinned = usePinned(visible);

  useEffect(() => {
    let cancelled = false;
    getStorageValue(FIRST_RUN_KEY, null).then((value) => { if (!cancelled) setPending(value === "pending"); });
    return () => { cancelled = true; };
  }, []);

  const finish = () => {
    setPending(false);
    setStorageValue(FIRST_RUN_KEY, "done");
  };

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      finish();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible]);

  const appEl = typeof document !== "undefined" ? document.querySelector(".app") : null;
  if (!appEl) return null;

  const id = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const shortcut = shortcutLabel("J");
  const content = {
    day: { icon: <DayIcon />, title: t("firstRunDayTitle"), body: t("firstRunDayBody") },
    ask: { icon: <SparkIcon />, title: t("firstRunAskTitle"), body: fill(t("firstRunAskBody"), { shortcut }) },
    pin: {
      icon: pinned ? <CheckIcon /> : <PinIcon />,
      title: pinned ? t("firstRunPinnedTitle") : t("firstRunPinTitle"),
      body: pinned ? t("firstRunPinnedBody") : t("firstRunPinBody"),
    },
  }[id];

  const textButton = `rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200 ${accent.focus}`;

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.section
          key="first-run"
          role="dialog"
          aria-label={t("firstRunLabel")}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="absolute inset-x-3 bottom-3 z-40 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl shadow-black/10 dark:border-slate-600/80 dark:bg-slate-800 dark:shadow-black/50"
        >
          <div className="flex items-start gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${id === "pin" && pinned ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300" : `${accent.soft} ${accent.text}`}`}>
              {content.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-slate-500">
                {fill(t("firstRunStep"), { n: step + 1, total: STEPS.length })}
              </p>
              <h2 className="mt-0.5 text-[15px] font-semibold text-gray-900 dark:text-slate-50">{content.title}</h2>
              <p className="mt-1 text-[12.5px] leading-snug text-gray-600 dark:text-slate-300">{content.body}</p>

              {id === "ask" && (
                <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
                  {shortcut.replace("+", " ").split(/(?<=⌘)|\s/).filter(Boolean).map((key) => (
                    <kbd key={key} className="min-w-[26px] rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-center text-[12px] font-semibold text-gray-700 shadow-[0_1px_0_rgba(0,0,0,0.08)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100">
                      {key}
                    </kbd>
                  ))}
                </div>
              )}

              {id === "pin" && !pinned && (
                <div className="mt-2.5 flex items-center gap-2 text-[12px] font-medium text-gray-500 dark:text-slate-400" aria-hidden="true">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200"><PuzzleIcon /></span>
                  <span>→</span>
                  <span className="flex h-7 items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2 text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100">
                    Calendario <span className={accent.text}><PinIcon /></span>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <div className="flex gap-1.5" aria-hidden="true">
              {STEPS.map((stepId, index) => (
                <span key={stepId} className={`h-1.5 rounded-full transition-all ${index === step ? `w-4 ${accent.fill}` : "w-1.5 bg-gray-200 dark:bg-slate-600"}`} />
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1">
              {step > 0 ? (
                <button type="button" onClick={() => setStep(step - 1)} className={textButton}>{t("firstRunBack")}</button>
              ) : (
                <button type="button" onClick={finish} className={textButton}>{t("firstRunSkip")}</button>
              )}
              {id === "ask" && (
                <button
                  type="button"
                  onClick={() => { finish(); openAsk(); }}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold ${accent.soft} ${accent.text} ${accent.focus}`}
                >
                  {t("firstRunAskTry")}
                </button>
              )}
              <button
                type="button"
                onClick={() => (isLast ? finish() : setStep(step + 1))}
                className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold ${accent.solid} ${accent.focus}`}
              >
                {isLast ? t("firstRunDone") : t("firstRunNext")}
              </button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>,
    appEl,
  );
};

export default FirstRunGuide;
