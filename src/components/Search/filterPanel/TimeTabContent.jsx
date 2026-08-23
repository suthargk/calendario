import { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { borderColor, subtleBgColor, textColor } from "../../../color";
import DateRangeCalendar from "../DateRangeCalendar";
import { DATE_FILTER_OPTIONS, DURATION_FILTER_OPTIONS, TIME_OF_DAY_FILTER_OPTIONS } from "../searchUtils";
import { ANY_TIME_ICON, DATE_RANGE_ICONS, DURATION_ICONS, TIME_OF_DAY_ICONS } from "./filterPanelIcons";
import FilterToggleButton from "./FilterToggleButton";
import TimeOfDayButton from "./TimeOfDayButton";

const TimeTabContent = ({
  whenChip,
  applyWhen,
  timeChip,
  applyTimeOfDay,
  clearTimeOfDay,
  durationChip,
  applyDuration,
  customFrom,
  customTo,
  setCustomFrom,
  setCustomTo,
  activeCustomRange,
  applyCustomRange,
  clearCustomRange,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <motion.div
      key="time"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.15 }}
      className="space-y-3"
    >
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("dateRange")}</p>
        <div className="flex flex-wrap gap-1.5">
          {DATE_FILTER_OPTIONS.map(({ id, labelKey }) => (
            <FilterToggleButton
              key={id}
              Icon={DATE_RANGE_ICONS[id].Icon}
              iconColorClass={DATE_RANGE_ICONS[id].colorClass}
              label={t(labelKey)}
              isActive={whenChip?.value === id}
              onClick={() => applyWhen(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("timeOfDay")}</p>
        <div className="grid grid-cols-2 gap-1.5">
          <TimeOfDayButton
            Icon={ANY_TIME_ICON.Icon}
            iconColorClass={ANY_TIME_ICON.colorClass}
            label={t("timeOfDayAnyTime")}
            isActive={!timeChip}
            onClick={clearTimeOfDay}
            focusRingClass={focusRingClass}
          />
          {TIME_OF_DAY_FILTER_OPTIONS.map(({ id, labelKey, helperKey }) => (
            <TimeOfDayButton
              key={id}
              Icon={TIME_OF_DAY_ICONS[id].Icon}
              iconColorClass={TIME_OF_DAY_ICONS[id].colorClass}
              label={t(labelKey)}
              helperText={t(helperKey)}
              isActive={timeChip?.value === id}
              onClick={() => applyTimeOfDay(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("durationLabel")}</p>
        <div className="flex flex-wrap gap-1.5">
          {DURATION_FILTER_OPTIONS.map(({ id, labelKey }) => (
            <FilterToggleButton
              key={id}
              Icon={DURATION_ICONS[id].Icon}
              iconColorClass={DURATION_ICONS[id].colorClass}
              label={t(labelKey)}
              isActive={durationChip?.value === id}
              onClick={() => applyDuration(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("customRange")}</p>
        <DateRangeCalendar
          from={customFrom}
          to={customTo}
          onChange={(nextFrom, nextTo) => {
            setCustomFrom(nextFrom);
            setCustomTo(nextTo);
          }}
          focusRingClass={focusRingClass}
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={applyCustomRange}
            disabled={!customFrom || !customTo}
            className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border disabled:opacity-50 ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${focusRingClass}`}
          >
            {t("applyRange")}
          </button>
          {activeCustomRange && (
            <button
              type="button"
              onClick={clearCustomRange}
              aria-label={t("clearCustomRange")}
              className={`p-1 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded ${focusRingClass}`}
            >
              <CloseSolidIcon className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default TimeTabContent;
