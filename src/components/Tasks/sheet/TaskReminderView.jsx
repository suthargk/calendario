import { useMemo, useRef, useState } from "react";

import dayjs from "dayjs";
import { AnimatePresence } from "framer-motion";

import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CalendarWeekIcon from "../../../assets/icons/CalendarWeekIcon";
import SunriseIcon from "../../../assets/icons/SunriseIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import useAccentClasses from "../../common/useAccentClasses";
import { useCreateEvent } from "../../CreateEvent/CreateEventContext";
import DatePopover from "../../CreateEvent/parts/DatePopover";
import SubHeader from "../../CreateEvent/parts/SubHeader";
import TimeField from "../../CreateEvent/parts/TimeField";
import { AutoHeightSheetBody, Checkmark, FieldButton, PrimaryButton, SecondaryButton, SheetFooter } from "../../CreateEvent/parts/ui";
import { reminderPresets } from "./taskForm";
import { formatClock, formatShortDate } from "./taskSheetLabels";

const PRESET_ICONS = { later: TimeClockOutlinedIcon, tomorrow: SunriseIcon, nextWeek: CalendarWeekIcon };
const PRESET_KEYS = { later: "taskLaterToday", tomorrow: "tomorrow", nextWeek: "taskNextWeek" };

// To Do's reminder: a quick pick, or any date and time. Nothing changes on
// the task until Save; Remove clears it.
const TaskReminderView = () => {
  const accent = useAccentClasses();
  const { form, setField, back, t, language, timeFormat } = useCreateEvent();
  const presets = useMemo(() => reminderPresets(new Date()), []);
  const initial = form.reminder || presets[0].at;
  const [value, setValue] = useState(initial);
  const [isDateOpen, setIsDateOpen] = useState(false);
  const dateRef = useRef(null);

  const date = dayjs(value).format("YYYY-MM-DD");
  const time = dayjs(value).format("HH:mm");
  const setDateTime = (nextDate, nextTime) => setValue(dayjs(`${nextDate}T${nextTime}`).toISOString());

  return (
    <>
      <SubHeader title={t("remindMe")} subtitle={t("taskToDoShort")} />
      <AutoHeightSheetBody>
        <div role="radiogroup" aria-label={t("remindMe")} className="space-y-0.5">
          {presets.map((preset) => {
            const Icon = PRESET_ICONS[preset.id];
            const isSelected = dayjs(value).isSame(preset.at, "minute");
            const when =
              preset.id === "later"
                ? formatClock(preset.at, language, timeFormat)
                : `${new Intl.DateTimeFormat(language, { weekday: "short" }).format(new Date(preset.at))}, ${formatClock(preset.at, language, timeFormat)}`;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setValue(preset.at)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors ${accent.focus} ${
                  isSelected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800/60"
                }`}
              >
                <span className={isSelected ? accent.text : "text-gray-500 dark:text-slate-400"}>
                  <Icon width={17} height={17} aria-hidden="true" />
                </span>
                <span className={`flex-1 ${isSelected ? "font-semibold" : ""} text-gray-900 dark:text-slate-50`}>
                  {t(PRESET_KEYS[preset.id])}
                </span>
                <span className="text-gray-500 dark:text-slate-400">{when}</span>
                {isSelected && <Checkmark />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-slate-800">
          <p className="flex items-center gap-2 px-1 text-[13px] text-gray-900 dark:text-slate-50">
            <CalendarIcon width={16} height={16} aria-hidden="true" className="text-gray-500 dark:text-slate-400" />
            {t("taskPickDateTime")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div ref={dateRef}>
              <FieldButton
                icon={<CalendarIcon width={15} height={15} />}
                onClick={() => setIsDateOpen((open) => !open)}
                active={isDateOpen}
                ariaLabel={t("taskReminderDate")}
                compact
              >
                {formatShortDate(date, language)}
              </FieldButton>
            </div>
            <TimeField value={time} onChange={(next) => setDateTime(date, next)} ariaLabel={t("taskReminderTime")} compact />
          </div>
          <AnimatePresence>
            {isDateOpen && (
              <DatePopover
                anchorRef={dateRef}
                value={date}
                language={language}
                labels={{ title: t("taskReminderDate"), previousMonth: t("previousMonth"), nextMonth: t("nextMonth") }}
                onSelect={(next) => {
                  setDateTime(next, time);
                  setIsDateOpen(false);
                }}
                onClose={() => setIsDateOpen(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </AutoHeightSheetBody>
      <SheetFooter>
        <SecondaryButton
          onClick={() => {
            setField({ reminder: null });
            back();
          }}
        >
          {t("taskRemoveReminder")}
        </SecondaryButton>
        <PrimaryButton
          onClick={() => {
            setField({ reminder: value });
            back();
          }}
        >
          {t("taskSave")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default TaskReminderView;
