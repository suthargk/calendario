import React, { useContext, useEffect, useState } from "react";

import { AccentColorContext } from "../../../../App";
import CalendarCheckIcon from "../../../../assets/icons/CalendarCheckIcon";
import CheckedIcon from "../../../../assets/icons/CheckedIcon";
import LockIcon from "../../../../assets/icons/LockIcon";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import { bgColor } from "../../../../color";
import { useTranslation } from "../../../../i18n";
import AlertOverlay from "../../../common/AlertOverlay";
import RadioButton from "../../../common/RadioButton";
import { RSVP_STYLES } from "./rsvpConfig";

const RsvpCard = ({ status, label, description, selected, onClick }) => {
  const {
    icon: Icon,
    idle,
    idleBadge,
    selected: selectedClassName,
  } = RSVP_STYLES[status];

  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-between gap-1 rounded-xl border p-3 text-center transition-colors ${
        selected ? selectedClassName : idle
      }`}
    >
      {selected ? (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
          <Icon width={16} height={16} className="text-white" />
        </span>
      ) : (
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${idleBadge}`}
        >
          <Icon width={16} height={16} />
        </span>
      )}
      <span className="text-xs font-semibold">{label}</span>
      <span
        className={`text-[10px] leading-tight ${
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
  provider,
  currentResponseStatus,
  isSaving,
  onSave,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const seedStatus = (status) => (RSVP_STYLES[status] ? status : null);
  const [selectedStatus, setSelectedStatus] = useState(() =>
    seedStatus(currentResponseStatus),
  );
  const [scopeValue, setScopeValue] = useState("this_event");
  const [showDisabledTooltip, setShowDisabledTooltip] = useState(false);
  const isSaveDisabled = !selectedStatus || isSaving;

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
              <p className="mb-3 text-xs font-semibold text-gray-900 dark:text-slate-50">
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
                {provider !== "outlook" && (
                  <RadioButton
                    variant="plain"
                    value={scopeValue === "this_and_following_events"}
                    label={t("thisAndFollowingEvents")}
                    description={t("rsvpThisAndFollowingEventsDescription")}
                    id="rsvp_overlay_this_and_following"
                    groupName="rsvp_overlay_scope"
                    onChange={() => setScopeValue("this_and_following_events")}
                  />
                )}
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
        <div className="p-3">
          <div
            className="relative"
            onMouseEnter={() => !selectedStatus && setShowDisabledTooltip(true)}
            onMouseLeave={() => setShowDisabledTooltip(false)}
          >
            {showDisabledTooltip && !selectedStatus && (
              <div className="absolute bottom-full right-0 mb-2 w-max max-w-[220px] rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg dark:bg-slate-700">
                {t("rsvpSaveDisabledTooltip")}
                <div className="absolute right-4 top-full h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-gray-900 dark:border-t-slate-700" />
              </div>
            )}
            <button
              onClick={() => onSave(selectedStatus, scopeValue)}
              disabled={isSaveDisabled}
              className={`flex w-full items-center justify-center gap-1.5 rounded-xl p-2.5 text-sm font-medium transition-colors ${
                isSaveDisabled
                  ? "cursor-not-allowed bg-gray-100 text-gray-400 dark:bg-slate-800 dark:text-slate-500"
                  : `text-white hover:opacity-90 ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`
              }`}
            >
              {isSaving ? (
                <SpinnerIcon width={14} height={14} className="fill-white" />
              ) : (
                <CheckedIcon width={14} height={14} />
              )}
              {t("saveResponse")}
            </button>
          </div>
        </div>
      }
    />
  );
};

export default RsvpOverlay;
