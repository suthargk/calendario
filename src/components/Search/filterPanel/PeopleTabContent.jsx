import { motion } from "framer-motion";

import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import OrganizerIcon from "../../../assets/icons/OrganizerIcon";
import { ORGANIZER_FILTER_OPTIONS, SIZE_FILTER_OPTIONS } from "../searchUtils";
import { ORGANIZER_ICONS, SIZE_ICONS } from "./filterPanelIcons";
import FilterToggleButton from "./FilterToggleButton";
import TimeOfDayButton from "./TimeOfDayButton";

const PeopleTabContent = ({
  organizerChip,
  applyOrganizer,
  attendeeInput,
  setAttendeeInput,
  commitAttendee,
  organizerInput,
  setOrganizerInput,
  commitOrganizer,
  sizeChip,
  applySize,
  externalChip,
  toggleExternalAttendees,
  focusRingClass,
  t,
}) => (
  <motion.div
    key="people"
    initial={{ opacity: 0, x: 8 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -8 }}
    transition={{ duration: 0.15 }}
    className="space-y-3"
  >
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("hostedByLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {ORGANIZER_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={ORGANIZER_ICONS[id].Icon}
            iconColorClass={ORGANIZER_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={organizerChip?.value === id}
            onClick={() => applyOrganizer(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <div className="grid grid-cols-2 gap-2">
      <label className="space-y-1.5 min-w-0 block">
        <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-slate-400">
          <AttendeeOutlineIcon width={12} height={12} className="shrink-0" />
          {t("attendeeFilterLabel")}
        </span>
        <input
          type="text"
          value={attendeeInput}
          onChange={(e) => setAttendeeInput(e.target.value)}
          onBlur={commitAttendee}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitAttendee();
            }
          }}
          placeholder={t("attendeeFilterPlaceholder")}
          spellCheck={false}
          autoComplete="off"
          className={`w-full text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${focusRingClass}`}
        />
      </label>
      <label className="space-y-1.5 min-w-0 block">
        <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-slate-400">
          <OrganizerIcon width={12} height={12} className="shrink-0" />
          {t("organizerFilterLabel")}
        </span>
        <input
          type="text"
          value={organizerInput}
          onChange={(e) => setOrganizerInput(e.target.value)}
          onBlur={commitOrganizer}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitOrganizer();
            }
          }}
          placeholder={t("organizerFilterPlaceholder")}
          spellCheck={false}
          autoComplete="off"
          className={`w-full text-xs px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-800 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${focusRingClass}`}
        />
      </label>
    </div>

    <div className="space-y-1.5">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("sizeLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {SIZE_FILTER_OPTIONS.map(({ id, labelKey }) => (
          <FilterToggleButton
            key={id}
            Icon={SIZE_ICONS[id].Icon}
            iconColorClass={SIZE_ICONS[id].colorClass}
            label={t(labelKey)}
            isActive={sizeChip?.value === id}
            onClick={() => applySize(id)}
            focusRingClass={focusRingClass}
          />
        ))}
      </div>
    </div>

    <TimeOfDayButton
      Icon={GlobeOutlineIcon}
      iconColorClass="text-teal-500 dark:text-teal-400"
      label={t("externalAttendees")}
      helperText={t("externalAttendeesHelper")}
      isActive={Boolean(externalChip)}
      onClick={toggleExternalAttendees}
      focusRingClass={focusRingClass}
      fullWidth
    />
  </motion.div>
);

export default PeopleTabContent;
