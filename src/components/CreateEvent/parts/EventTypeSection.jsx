import { useEffect } from "react";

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

const EventTypeSection = () => {
  const { form, setField, t, currentAccount } = useCreateEvent();
  const accent = useAccentClasses();
  const unavailable = form.provider === "google" && isPersonalGoogleAccount(currentAccount?.email);
  const special = Boolean(form.eventType) && form.eventType !== "default";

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
      <div role="radiogroup" aria-label={t("eventTypeLabel")} className="flex gap-1.5">
        {EVENT_TYPES.map((type) => {
          const selected = (form.eventType || "default") === type.value;
          return (
            <button
              key={type.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={unavailable && type.value !== "default"}
              onClick={() => choose(type.value)}
              className={`h-7 rounded-full border px-2.5 text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${accent.focus} ${
                selected
                  ? `border-transparent ${accent.solid}`
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60"
              }`}
            >
              {t(type.key)}
            </button>
          );
        })}
      </div>

      {unavailable && (
        <p className="text-[11px] leading-snug text-gray-400 dark:text-slate-500">{t("eventTypePersonalAccount")}</p>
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
