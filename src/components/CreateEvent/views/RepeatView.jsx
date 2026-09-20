import { createElement } from "react";

import BriefcaseIcon from "../../../assets/icons/BriefcaseIcon";
import CalendarMonthIcon from "../../../assets/icons/CalendarMonthIcon";
import CalendarWeekIcon from "../../../assets/icons/CalendarWeekIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import SettingIcon from "../../../assets/icons/SettingIcon";
import SunIcon from "../../../assets/icons/SunIcon";
import { getRepeatPresetTypes, REPEAT_TYPES } from "../../../utils/eventRecurrence";
import { useCreateEvent } from "../CreateEventContext";
import { getCustomSummary, getPresetDescription, getPresetTitle } from "../repeatLabels";
import SubHeader from "../parts/SubHeader";
import { OptionRow, SheetBody } from "../parts/ui";

const ICON = { width: 18, height: 18 };

const TYPE_ICONS = {
  [REPEAT_TYPES.NONE]: CheckedRoundedIcon,
  [REPEAT_TYPES.DAILY]: SunIcon,
  [REPEAT_TYPES.WEEKLY]: CalendarWeekIcon,
  [REPEAT_TYPES.MONTHLY_NTH]: CalendarMonthIcon,
  [REPEAT_TYPES.MONTHLY_LAST]: CalendarMonthIcon,
  [REPEAT_TYPES.YEARLY]: RefreshIcon,
  [REPEAT_TYPES.WEEKDAYS]: BriefcaseIcon,
  [REPEAT_TYPES.CUSTOM]: SettingIcon,
};

const RepeatView = () => {
  const { form, dispatch, go, back, t, language } = useCreateEvent();
  const { repeat, startDate } = form;

  const options = [...getRepeatPresetTypes(startDate), REPEAT_TYPES.CUSTOM].map((type) => ({
    type,
    title: getPresetTitle(type, t),
    subtitle:
      type === REPEAT_TYPES.CUSTOM && repeat.type === REPEAT_TYPES.CUSTOM
        ? getCustomSummary(repeat.custom, startDate, t, language)
        : getPresetDescription(type, startDate, t, language),
    selected: repeat.type === type,
  }));

  return (
    <>
      <SubHeader title={t("repeat")} subtitle={t("repeatIntro")} centered />
      <SheetBody>
        <div role="radiogroup" aria-label={t("repeat")}>
          {options.map((option, index) => (
            <OptionRow
              key={option.type}
              icon={createElement(TYPE_ICONS[option.type], ICON)}
              title={option.title}
              subtitle={option.subtitle}
              selected={option.selected}
              divider={index > 0 && !option.selected && !options[index - 1].selected}
              onSelect={() => {
                if (option.type === REPEAT_TYPES.CUSTOM) return go("customRepeat");
                dispatch({ type: "setRepeat", patch: { type: option.type } });
                back();
              }}
            />
          ))}
        </div>
      </SheetBody>
    </>
  );
};

export default RepeatView;
