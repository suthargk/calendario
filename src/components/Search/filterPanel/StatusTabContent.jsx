import { motion } from "framer-motion";

import { EVENT_STATUS_FILTER_OPTIONS, PAST_DATE_FILTER_OPTIONS, RSVP_STATUS_FILTER_OPTIONS } from "../searchUtils";
import { EVENT_STATUS_ICONS, PAST_DATE_ICONS, RSVP_STATUS_ICONS } from "./filterPanelIcons";
import FilterToggleButton from "./FilterToggleButton";

const StatusTabContent = ({
  rsvpChip,
  applyRsvpStatus,
  statusChip,
  applyEventStatus,
  whenChip,
  applyWhen,
  focusRingClass,
  t,
}) => (
  <motion.div
    key="status"
    initial={{ opacity: 0, x: 8 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -8 }}
    transition={{ duration: 0.15 }}
    className="space-y-3"
  >
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("myRsvpStatus")}</p>
      <div className="flex flex-wrap gap-1.5">
        {RSVP_STATUS_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={RSVP_STATUS_ICONS[id].Icon}
            iconColorClass={RSVP_STATUS_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={rsvpChip?.value === id}
            onClick={() => applyRsvpStatus(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("eventStatusLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {EVENT_STATUS_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={EVENT_STATUS_ICONS[id].Icon}
            iconColorClass={EVENT_STATUS_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={statusChip?.value === id}
            onClick={() => applyEventStatus(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("pastEvents")}</p>
      <div className="flex flex-wrap gap-1.5">
        {PAST_DATE_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={PAST_DATE_ICONS[id].Icon}
            iconColorClass={PAST_DATE_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={whenChip?.value === id}
            onClick={() => applyWhen(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>
  </motion.div>
);

export default StatusTabContent;
