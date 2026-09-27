import { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import GmailIcon from "../../../assets/icons/GmailIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../assets/icons/ZoomIcon";
import { borderColor, subtleBgColor, textColor } from "../../../color";
import { getCalendarDisplayName } from "../../../hooks/useCalendarInfo";
import { DESCRIPTION_FILTER_OPTIONS, FILETYPE_FILTER_OPTIONS } from "../searchUtils";
import { DESCRIPTION_ICONS, FILETYPE_ICONS } from "./filterPanelIcons";
import FilterToggleButton from "./FilterToggleButton";

const MoreTabContent = ({
  descriptionChip,
  applyDescription,
  filetypeChip,
  applyFiletype,
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <motion.div
      key="more"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.15 }}
      className="space-y-3"
    >
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("descriptionLabel")}</p>
        <div className="flex flex-wrap gap-1.5">
          {DESCRIPTION_FILTER_OPTIONS.map(({ id, labelKey }) => (
            <FilterToggleButton
              key={id}
              Icon={DESCRIPTION_ICONS[id].Icon}
              iconColorClass={DESCRIPTION_ICONS[id].colorClass}
              label={t(labelKey)}
              isActive={descriptionChip?.value === id}
              onClick={() => applyDescription(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{t("attachmentTypeLabel")}</p>
        <div className="flex flex-wrap gap-1.5">
          {FILETYPE_FILTER_OPTIONS.map(({ id, labelKey }) => (
            <FilterToggleButton
              key={id}
              Icon={FILETYPE_ICONS[id].Icon}
              iconColorClass={FILETYPE_ICONS[id].colorClass}
              label={t(labelKey)}
              isActive={filetypeChip?.value === id}
              onClick={() => applyFiletype(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </div>

      {sources.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
            {t("calendarsFilterLabel")}
          </p>
          <div className="space-y-0.5 max-h-32 overflow-y-auto">
            {sources.map((source) => {
              const hasSeveralAccounts =
                new Set(sources.map((candidate) => candidate.accountKey)).size > 1;
              const isChecked =
                selectedCalendarKeys === null || selectedCalendarKeys.has(source.key);
              const ProviderIcon =
                source.provider === "outlook"
                  ? OutlookIcon
                  : source.provider === "zoom"
                    ? ZoomIcon
                    : GmailIcon;
              const name = source.calendar
                ? getCalendarDisplayName(source.calendar, t)
                : source.provider === "outlook"
                  ? "Outlook"
                  : source.provider === "zoom"
                    ? "Zoom"
                    : "Google";
              const dotColor = source.calendar?.backgroundColor || "#9CA3AF";

              return (
                <button
                  key={source.key}
                  type="button"
                  onClick={() => onToggleCalendarKey(source.key)}
                  className={`w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
                >
                  <span
                    className={`shrink-0 w-3.5 h-3.5 rounded flex items-center justify-center border ${
                      isChecked
                        ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
                        : "border-gray-300 dark:border-slate-600"
                    }`}
                  >
                    {isChecked && (
                      <CheckedRoundedIcon
                        width={10}
                        height={10}
                        className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                      />
                    )}
                  </span>
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                  />
                  <ProviderIcon width={11} height={11} className="shrink-0 text-gray-400 dark:text-slate-400" />
                  <span className="flex-1 min-w-0 text-left text-xs text-gray-600 dark:text-slate-300 whitespace-nowrap overflow-hidden text-ellipsis">
                    {name}
                    {/* Two accounts can both have a "Primary calendar" —
                        the account's email tells them apart. */}
                    {hasSeveralAccounts && source.email && (
                      <span className="ml-1 text-gray-400 dark:text-slate-500">· {source.email}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default MoreTabContent;
