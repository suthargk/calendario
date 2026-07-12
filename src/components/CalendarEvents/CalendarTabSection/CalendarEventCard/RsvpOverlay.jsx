import React, { useEffect, useState } from "react";

import CalendarCheckIcon from "../../../../assets/icons/CalendarCheckIcon";
import LockIcon from "../../../../assets/icons/LockIcon";
import PrevChevron from "../../../../assets/icons/PrevChevron";
import { useTranslation } from "../../../../i18n";
import AlertOverlay from "../../../common/AlertOverlay";
import RadioButton from "../../../common/RadioButton";
import { RSVP_STYLES } from "./rsvpConfig";

const RsvpCard = ({ status, label, description, selected, onClick }) => {
  const {
    icon: Icon,
    idleIcon,
    selected: selectedClassName,
  } = RSVP_STYLES[status];

  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-between gap-1.5 rounded-xl border p-3 text-center transition-colors ${
        selected
          ? selectedClassName
          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:hover:bg-slate-800/60"
      }`}
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-full ${
          selected ? "bg-white/20" : "bg-gray-100 dark:bg-slate-700"
        }`}
      >
        <Icon
          width={16}
          height={16}
          className={selected ? "text-white" : idleIcon}
        />
      </span>
      <span
        className={`text-xs font-semibold ${
          selected ? "text-white" : "text-gray-900 dark:text-slate-50"
        }`}
      >
        {label}
      </span>
      <span
        className={`text-[11px] leading-tight ${
          selected ? "text-white/90" : "text-gray-500 dark:text-slate-400"
        }`}
      >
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
  const [step, setStep] = useState("status");
  const [selectedScope, setSelectedScope] = useState(null);

  // Re-seed the draft selection from the committed response each time the
  // overlay opens, rather than carrying over a stale in-progress choice.
  // Google/Outlook's "needsAction" (not yet responded) isn't one of the
  // three selectable options, so it seeds an empty selection instead.
  useEffect(() => {
    if (isOpen) {
      setSelectedStatus(seedStatus(currentResponseStatus));
      setStep("status");
      setSelectedScope(null);
    }
  }, [isOpen, currentResponseStatus]);

  const handleStatusSelect = (status) => {
    if (isSaving) return;
    setSelectedStatus(status);
    if (isRecurringEvent) {
      setStep("scope");
    } else {
      onSave(status, "this_event");
    }
  };

  const handleScopeSelect = (scope) => {
    if (isSaving) return;
    setSelectedScope(scope);
    onSave(selectedStatus, scope);
  };

  return (
    <AlertOverlay
      isAlertOverlayOpen={isOpen}
      setIsAlertOverlayOpen={setIsOpen}
      showCloseButton
      width="w-[320px]"
      icon={
        <CalendarCheckIcon width={24} height={24} className="text-blue-500" />
      }
      title={step === "scope" ? t("rsvpToRecurringEvent") : t("rsvpPrompt")}
      description={step === "scope" ? null : t("rsvpOverlaySubtitle")}
      body={
        step === "status" ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <RsvpCard
                status="accepted"
                label={t("rsvpYes")}
                description={t("rsvpGoingDescription")}
                selected={selectedStatus === "accepted"}
                onClick={() => handleStatusSelect("accepted")}
              />
              <RsvpCard
                status="tentative"
                label={t("rsvpMaybe")}
                description={t("rsvpMaybeDescription")}
                selected={selectedStatus === "tentative"}
                onClick={() => handleStatusSelect("tentative")}
              />
              <RsvpCard
                status="declined"
                label={t("rsvpNo")}
                description={t("rsvpNotGoingDescription")}
                selected={selectedStatus === "declined"}
                onClick={() => handleStatusSelect("declined")}
              />
            </div>

            <div className="flex items-start gap-2 border-t border-gray-100 pt-3 text-left text-xs text-gray-500 dark:border-slate-700/60 dark:text-slate-400">
              <LockIcon width={14} height={14} className="mt-0.5 shrink-0" />
              <span>{t("rsvpVisibilityNote")}</span>
            </div>
          </>
        ) : (
          <div className="text-left">
            <button
              onClick={() => setStep("status")}
              disabled={isSaving}
              className="mb-2 flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed dark:text-slate-400 dark:hover:text-slate-200"
            >
              <PrevChevron width={8} height={11} />
              {t("back")}
            </button>
            <div className="space-y-2">
              <RadioButton
                value={selectedScope === "this_event"}
                label={t("thisEvent")}
                description={t("rsvpThisEventDescription")}
                id="rsvp_overlay_this_event"
                groupName="rsvp_overlay_scope"
                onChange={() => handleScopeSelect("this_event")}
                isLoading={isSaving}
              />
              <RadioButton
                value={selectedScope === "all_events"}
                label={t("allEvents")}
                description={t("rsvpAllEventsDescription")}
                id="rsvp_overlay_all_events"
                groupName="rsvp_overlay_scope"
                onChange={() => handleScopeSelect("all_events")}
                isLoading={isSaving}
              />
            </div>
          </div>
        )
      }
    />
  );
};

export default RsvpOverlay;
