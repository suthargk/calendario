import { motion } from "framer-motion";

import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import OrganizerIcon from "../../../assets/icons/OrganizerIcon";
import {
  EVENT_TYPE_FILTER_OPTIONS,
  LOCATION_FILTER_OPTIONS,
  RECURRING_FILTER_OPTIONS,
  VIDEO_PLATFORM_FILTER_OPTIONS,
} from "../searchUtils";
import { EVENT_TYPE_ICONS, LOCATION_ICONS, PLATFORM_ICONS, RECURRING_ICONS } from "./filterPanelIcons";
import FilterToggleButton from "./FilterToggleButton";
import TimeOfDayButton from "./TimeOfDayButton";

const MeetingTabContent = ({
  platformChip,
  applyPlatform,
  locationChip,
  applyLocation,
  hasChip,
  applyEventType,
  recurringChip,
  applyRecurring,
  conflictsChip,
  toggleConflicts,
  awaitingChip,
  toggleAwaitingResponses,
  focusRingClass,
  t,
}) => (
  <motion.div
    key="meeting"
    initial={{ opacity: 0, x: 8 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -8 }}
    transition={{ duration: 0.15 }}
    className="space-y-3"
  >
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("platformLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {VIDEO_PLATFORM_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={PLATFORM_ICONS[id].Icon}
            iconColorClass={PLATFORM_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={platformChip?.value === id}
            onClick={() => applyPlatform(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("locationLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {LOCATION_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={LOCATION_ICONS[id].Icon}
            iconColorClass={LOCATION_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={locationChip?.value === id}
            onClick={() => applyLocation(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
        {t("meetingCharacteristics")}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {EVENT_TYPE_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={EVENT_TYPE_ICONS[id].Icon}
            iconColorClass={EVENT_TYPE_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={hasChip?.value === id}
            onClick={() => applyEventType(id)}
            focusRingClass={focusRingClass}
          />
        ))}
        {RECURRING_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={RECURRING_ICONS[id].Icon}
            iconColorClass={RECURRING_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={recurringChip?.value === id}
            onClick={() => applyRecurring(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="space-y-1.5">
      <TimeOfDayButton
        Icon={AlertCircleIcon}
        iconColorClass="text-orange-500 dark:text-orange-400"
        label={t("conflicts")}
        helperText={t("conflictsHelper")}
        isActive={Boolean(conflictsChip)}
        onClick={toggleConflicts}
        focusRingClass={focusRingClass}
        fullWidth
        tone="orange"
      />
      <TimeOfDayButton
        Icon={OrganizerIcon}
        iconColorClass="text-amber-500 dark:text-amber-400"
        label={t("awaitingResponses")}
        helperText={t("awaitingResponsesHelper")}
        isActive={Boolean(awaitingChip)}
        onClick={toggleAwaitingResponses}
        focusRingClass={focusRingClass}
        fullWidth
        tone="amber"
      />
    </div>
  </motion.div>
);

export default MeetingTabContent;
