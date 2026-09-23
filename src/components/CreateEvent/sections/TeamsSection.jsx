import { useEffect } from "react";

import { AnimatePresence, motion } from "framer-motion";

import TeamsIcon from "../../../assets/icons/TeamsIcon";
import { useCreateEvent } from "../CreateEventContext";
import { IosSwitch } from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";

const LinkIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </svg>
);

const InfoIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.25" />
    <path d="M12 11v5.5M12 7.75v.01" />
  </svg>
);

// The Teams toggle, mirroring MeetSection: the join link is minted by Graph
// once the event is created (isOnlineMeeting + onlineMeetingProvider), so
// until then the box only shows the shape it will take.
//
// Personal Microsoft accounts (outlook.com/hotmail.com/live.com) don't
// support Teams meetings — Graph accepts isOnlineMeeting/onlineMeetingProvider
// without complaint but silently creates the event with no meeting attached,
// which is indistinguishable from a bug unless it's caught here first. The
// calendar's own allowedOnlineMeetingProviders is the source of truth.
const TeamsSection = () => {
  const accent = useAccentClasses();
  const { form, setField, t, outlookAllCalendars } = useCreateEvent();
  const calendar = outlookAllCalendars.find((c) => c.id === form.calendarId);
  const supportsTeams = calendar
    ? (calendar.allowedOnlineMeetingProviders || []).includes("teamsForBusiness")
    : true;
  const isOn = supportsTeams && form.addTeamsMeeting;

  // A calendar switch (e.g. to an unsupported account) shouldn't leave a
  // stale "on" toggle silently no-op-ing at submit time.
  useEffect(() => {
    if (!supportsTeams && form.addTeamsMeeting) setField({ addTeamsMeeting: false });
  }, [supportsTeams, form.addTeamsMeeting, setField]);

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-3 px-3 py-2">
        <span aria-hidden="true" className="flex h-9 w-6 shrink-0 items-center justify-center">
          <TeamsIcon width={24} height={24} className="shrink-0" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-gray-900 dark:text-slate-50">
            {t("addTeamsMeeting")}
          </span>
          <span className="block text-[11px] text-gray-500 dark:text-slate-400">
            {supportsTeams ? t("teamsHint") : t("teamsUnsupported")}
          </span>
        </span>
        <IosSwitch
          label={t("addTeamsMeeting")}
          checked={isOn}
          disabled={!supportsTeams}
          onChange={(addTeamsMeeting) => setField({ addTeamsMeeting })}
        />
      </div>

      <AnimatePresence initial={false}>
        {isOn && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="space-y-2 px-3 pb-3">
              <div className={`flex h-8 items-center gap-2 rounded-lg px-2.5 text-[12px] text-gray-500 dark:text-slate-400 ${accent.tint}`}>
                <span className="shrink-0 text-gray-600 dark:text-slate-300">
                  <LinkIcon />
                </span>
                <span className="min-w-0 truncate">{t("teamsLinkPlaceholder")}</span>
              </div>
              <p className="flex items-start gap-2 text-[11px] text-gray-500 dark:text-slate-400">
                <span className="mt-px shrink-0">
                  <InfoIcon />
                </span>
                {t("teamsNote")}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TeamsSection;
