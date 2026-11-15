import { useEffect, useRef, useState } from "react";

import { motion, useReducedMotion } from "framer-motion";

import useAccentClasses from "../../common/useAccentClasses";
import { useCreateEvent } from "../CreateEventContext";
import { IosSwitch } from "./ui";

// Google's special event types. Both block the time and can decline
// invitations that land in it; neither has guests or a video call, and
// Google only allows them on a primary calendar.
export const EVENT_TYPES = [
  { value: "default", key: "eventTypeEvent" },
  { value: "focusTime", key: "eventTypeFocus" },
  { value: "outOfOffice", key: "eventTypeOutOfOffice" },
];

export const isSpecialEventType = (form) => form.provider === "google" && form.eventType && form.eventType !== "default";

// Personal Google accounts never get these types; only Workspace (work or
// school) accounts do, and only when their admin hasn't turned them off.
const isPersonalGoogleAccount = (email = "") => /@(gmail|googlemail)\.com$/i.test(email.trim());

// Outline icons for the three types: a calendar, headphones (Google's own
// symbol for Focus time) and a plane (away).
const typeIconProps = { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const TYPE_ICONS = {
  default: (
    <svg {...typeIconProps}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M16 3v4M8 3v4M3.5 10h17" /></svg>
  ),
  focusTime: (
    <svg {...typeIconProps}><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="4.5" height="6.5" rx="1.5" /><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.5" /></svg>
  ),
  outOfOffice: (
    <svg {...typeIconProps}><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" /></svg>
  ),
};
const LockIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);
const InfoIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="mt-px shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
);

const EventTypeSection = () => {
  const { form, setField, t, currentAccount } = useCreateEvent();
  const accent = useAccentClasses();
  const unavailable = form.provider === "google" && isPersonalGoogleAccount(currentAccount?.email);
  const special = Boolean(form.eventType) && form.eventType !== "default";
  // Clicking a type this account can't make doesn't select it: the note
  // saying why gives a little shake instead (a new key replays it).
  const [nudge, setNudge] = useState(0);
  const nudgeTimer = useRef(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => () => clearTimeout(nudgeTimer.current), []);
  const nudgeNote = () => {
    setNudge((n) => n + 1);
    clearTimeout(nudgeTimer.current);
    nudgeTimer.current = setTimeout(() => setNudge(0), 1400);
  };

  // Switched to a personal account (or a template brought it along): back
  // to a plain event, which is all such an account can make.
  useEffect(() => {
    if ((unavailable || form.provider !== "google") && special) setField({ eventType: "default" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unavailable, special, form.provider]);

  if (form.provider !== "google") return null;

  const choose = (eventType) => {
    const patch = { eventType };
    if (eventType !== "default") {
      // Only a primary calendar takes these.
      const primary = (currentAccount?.allCalendars || []).find((calendar) => calendar.primary);
      if (primary) patch.calendarId = primary.id;
      if (!form.title.trim() || EVENT_TYPES.some((type) => form.title === t(type.key))) patch.title = t(EVENT_TYPES.find((type) => type.value === eventType).key);
      patch.autoDecline = eventType === "outOfOffice" || Boolean(form.autoDecline);
    } else if (EVENT_TYPES.some((type) => form.title === t(type.key))) {
      patch.title = "";
    }
    setField(patch);
  };


  return (
    <div className="space-y-2">
      {/* Three equal tiles, icon over label: which kind of block this is. */}
      <div role="radiogroup" aria-label={t("eventTypeLabel")} className="grid grid-cols-3 gap-1.5">
        {EVENT_TYPES.map((type) => {
          const selected = (form.eventType || "default") === type.value;
          const locked = unavailable && type.value !== "default";
          return (
            <button
              key={type.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={locked || undefined}
              title={locked ? t("eventTypePersonalAccount") : undefined}
              onClick={() => (locked ? nudgeNote() : choose(type.value))}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-[11.5px] font-medium leading-tight transition-colors ${accent.focus} ${
                selected
                  ? `${accent.borderStrong} ${accent.tint} ${accent.text} shadow-[inset_0_0_0_1px_currentColor]`
                  : locked
                    ? "cursor-default border-gray-200 bg-white text-gray-500 opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-slate-700/60"
              }`}
            >
              {TYPE_ICONS[type.value]}
              <span className={`text-center ${selected ? "font-semibold" : ""}`}>{t(type.key)}</span>
              {locked && (
                <span className="absolute right-1 top-1 text-gray-400 dark:text-slate-500">
                  <LockIcon />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {unavailable && (
        <motion.p
          key={nudge ? `nudge-${nudge}` : "note"}
          role="note"
          animate={nudge && !reduceMotion ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.4 }}
          className={`flex items-start gap-1.5 rounded-md px-1.5 py-1 text-[11.5px] leading-snug transition-colors duration-300 ${
            nudge
              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
              : "text-gray-500 dark:text-slate-400"
          }`}
        >
          <InfoIcon />
          {t("eventTypePersonalAccount")}
        </motion.p>
      )}

      {special && (
        <div className="space-y-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-gray-900 dark:text-slate-50">{t("eventTypeAutoDecline")}</span>
              <span className="block text-[11.5px] leading-snug text-gray-500 dark:text-slate-400">{t("eventTypeAutoDeclineHint")}</span>
            </span>
            <IosSwitch label={t("eventTypeAutoDecline")} checked={Boolean(form.autoDecline)} onChange={(autoDecline) => setField({ autoDecline })} />
          </div>
          {form.autoDecline && (
            <input
              value={form.declineMessage || ""}
              onChange={(e) => setField({ declineMessage: e.target.value })}
              placeholder={t("eventTypeDeclineMessage")}
              aria-label={t("eventTypeDeclineMessage")}
              maxLength={500}
              className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-[12.5px] text-gray-900 outline-none placeholder:text-gray-400 focus:border-gray-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50 dark:placeholder:text-slate-500"
            />
          )}
          <p className="text-[11px] leading-snug text-gray-400 dark:text-slate-500">{t("eventTypeNote")}</p>
        </div>
      )}
    </div>
  );
};

export default EventTypeSection;
