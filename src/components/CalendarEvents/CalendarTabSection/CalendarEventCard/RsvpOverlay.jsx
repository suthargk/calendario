import React, { useEffect, useState } from "react";

import CalendarCheckIcon from "../../../../assets/icons/CalendarCheckIcon";
import LockIcon from "../../../../assets/icons/LockIcon";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import { useTranslation } from "../../../../i18n";
import AlertOverlay from "../../../common/AlertOverlay";
import RadioButton from "../../../common/RadioButton";
import { RSVP_STYLES } from "./rsvpConfig";

const RsvpCard = ({ status, label, description, selected, onClick }) => {
  const { icon: Icon, idle, idleBadge, selected: selectedClassName } =
    RSVP_STYLES[status];

  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-center transition-colors ${
        selected ? selectedClassName : idle
      }`}
    >
      {selected ? (
        <Icon width={16} height={16} className="text-white" />
      ) : (
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-white ${idleBadge}`}
        >
          <Icon width={12} height={12} />
        </span>
      )}
      <span className="text-sm font-semibold">{label}</span>
      <span className="text-[11px] leading-tight opacity-80">
        {description}
      </span>
    </button>
  );
};

const RsvpOverlay = ({
  isOpen,
  setIsOpen,
  isRecurringEvent,
  currentResponseStatus,
  isSaving,
  onSave,
}) => {
  const { t } = useTranslation();
  const seedStatus = (status) => (RSVP_STYLES[status] ? status : null);
  const [selectedStatus, setSelectedStatus] = useState(() =>
    seedStatus(currentResponseStatus),
  );
  const [scopeValue, setScopeValue] = useState("this_event");

  // Re-seed the draft selection from the committed response each time the
  // overlay opens, rather than carrying over a stale in-progress choice.
  // Google/Outlook's "needsAction" (not yet responded) isn't one of the
  // three selectable options, so it seeds an empty selection instead.
  useEffect(() => {
    if (isOpen) {
      setSelectedStatus(seedStatus(currentResponseStatus));
      setScopeValue("this_event");
    }
  }, [isOpen, currentResponseStatus]);

  return (
    <AlertOverlay
      isAlertOverlayOpen={isOpen}
      setIsAlertOverlayOpen={setIsOpen}
      showCloseButton
      width="w-[310px]"
      icon={
        <CalendarCheckIcon width={24} height={24} className="text-blue-500" />
      }
      title={t("rsvpPrompt")}
      description={t("rsvpOverlaySubtitle")}
      body={
        <>
          <div className="grid grid-cols-3 gap-2">
            <RsvpCard
              status="accepted"
              label={t("rsvpYes")}
              description={t("rsvpGoingDescription")}
              selected={selectedStatus === "accepted"}
              onClick={() => setSelectedStatus("accepted")}
            />
            <RsvpCard
              status="tentative"
              label={t("rsvpMaybe")}
              description={t("rsvpMaybeDescription")}
              selected={selectedStatus === "tentative"}
              onClick={() => setSelectedStatus("tentative")}
            />
            <RsvpCard
              status="declined"
              label={t("rsvpNo")}
              description={t("rsvpNotGoingDescription")}
              selected={selectedStatus === "declined"}
              onClick={() => setSelectedStatus("declined")}
            />
          </div>

          {isRecurringEvent && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-left dark:border-slate-700 dark:bg-slate-800/60">
              <p className="mb-3 text-sm font-semibold text-gray-900 dark:text-slate-50">
                {t("rsvpToRecurringEvent")}
              </p>
              <div className="space-y-3">
                <RadioButton
                  variant="plain"
                  value={scopeValue === "this_event"}
                  label={t("thisEvent")}
                  description={t("rsvpThisEventDescription")}
                  id="rsvp_overlay_this_event"
                  groupName="rsvp_overlay_scope"
                  onChange={() => setScopeValue("this_event")}
                />
                <RadioButton
                  variant="plain"
                  value={scopeValue === "all_events"}
                  label={t("allEvents")}
                  description={t("rsvpAllEventsDescription")}
                  id="rsvp_overlay_all_events"
                  groupName="rsvp_overlay_scope"
                  onChange={() => setScopeValue("all_events")}
                />
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 text-left text-xs text-gray-500 dark:text-slate-400">
            <LockIcon width={14} height={14} className="mt-0.5 shrink-0" />
            <span>{t("rsvpVisibilityNote")}</span>
          </div>
        </>
      }
      footerAction={
        <div className="flex justify-end p-3">
          <button
            onClick={() => onSave(selectedStatus, scopeValue)}
            disabled={!selectedStatus || isSaving}
            className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-teal-500 disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-600"
          >
            {isSaving && (
              <SpinnerIcon width={14} height={14} className="fill-white" />
            )}
            {t("saveResponse")}
          </button>
        </div>
      }
    />
  );
};

export default RsvpOverlay;
