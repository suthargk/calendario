import { createElement } from "react";

import BriefcaseIcon from "../../../assets/icons/BriefcaseIcon";
import CalendarMonthIcon from "../../../assets/icons/CalendarMonthIcon";
import CalendarWeekIcon from "../../../assets/icons/CalendarWeekIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import SettingIcon from "../../../assets/icons/SettingIcon";
import SunIcon from "../../../assets/icons/SunIcon";
import { matchPreset, presetRule, TASK_REPEAT_PRESETS } from "../../../store/services/tasks/taskRecurrence";
import useAccentClasses from "../../common/useAccentClasses";
import { useCreateEvent } from "../../CreateEvent/CreateEventContext";
import SubHeader from "../../CreateEvent/parts/SubHeader";
import { Checkmark, SheetBody } from "../../CreateEvent/parts/ui";
import ProviderBadge from "../parts/ProviderBadge";
import { fillText } from "../taskLabels";
import { formatShortDate, presetDetail, presetTitle, repeatLabel } from "./taskSheetLabels";

const ICON = { width: 18, height: 18 };
const PRESET_ICONS = {
  none: CloseSolidIcon,
  daily: SunIcon,
  weekdays: BriefcaseIcon,
  weekly: CalendarWeekIcon,
  monthly: CalendarMonthIcon,
  yearly: RefreshIcon,
};

const OptionButton = ({ icon, title, detail, selected, onClick, role = "radio", trailing }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === "radio" ? selected : undefined}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors ${accent.focus} ${
        selected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800/60"
      }`}
    >
      <span className={selected ? accent.text : "text-gray-500 dark:text-slate-400"}>{icon}</span>
      <span className={`min-w-0 flex-1 truncate text-gray-900 dark:text-slate-50 ${selected ? "font-semibold" : ""}`}>{title}</span>
      {detail && <span className={`max-w-[50%] truncate ${selected ? accent.text : "text-gray-500 dark:text-slate-400"}`}>{detail}</span>}
      {selected && <Checkmark />}
      {trailing}
    </button>
  );
};

// How often the task repeats, counted from its due date. For Google Tasks
// (which can't repeat) Calendario keeps the rule and adds each next task.
const TaskRepeatView = () => {
  const { form, dispatch, go, back, t, language, today } = useCreateEvent();
  const dueDate = form.dueDate || today;
  const current = form.recurrence ? matchPreset(form.recurrence, dueDate) : "none";

  const choose = (preset) => {
    dispatch({ type: "setRecurrence", recurrence: preset === "none" ? null : presetRule(preset, dueDate), today });
    back();
  };

  return (
    <>
      <SubHeader title={t("repeat")} subtitle={fillText(t("taskRepeatBasedOn"), { date: formatShortDate(dueDate, language) })} />
      <SheetBody className="space-y-2">
        <div role="radiogroup" aria-label={t("repeat")} className="space-y-0.5">
          {["none", ...TASK_REPEAT_PRESETS].map((preset) => (
            <OptionButton
              key={preset}
              icon={createElement(PRESET_ICONS[preset], ICON)}
              title={preset === "none" ? t("repeatNone") : presetTitle(preset, t)}
              detail={preset === "none" || preset === "daily" ? null : presetDetail(preset, dueDate, t, language)}
              selected={current === preset}
              onClick={() => choose(preset)}
            />
          ))}
        </div>
        <div className="border-t border-gray-100 pt-2 dark:border-slate-800">
          <OptionButton
            role="button"
            icon={<SettingIcon {...ICON} />}
            title={t("taskRepeatCustom")}
            detail={current === "custom" ? repeatLabel(form.recurrence, dueDate, t, language) : null}
            selected={current === "custom"}
            onClick={() => go("customRepeat")}
            trailing={<NextChevron width={6} height={10} className="shrink-0 text-gray-400 dark:text-slate-500" />}
          />
        </div>
        {form.provider === "google" && (
          <p className="flex gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-[12px] leading-relaxed text-gray-600 dark:border-slate-700 dark:text-slate-300">
            <ProviderBadge provider="google" t={t} className="mt-0.5" />
            {t("taskGoogleRepeatSheetNote")}
          </p>
        )}
      </SheetBody>
    </>
  );
};

export default TaskRepeatView;
