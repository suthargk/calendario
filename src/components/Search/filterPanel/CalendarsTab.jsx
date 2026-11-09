import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import CheckedIcon from "../../../assets/icons/CheckedIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { getCalendarDisplayName } from "../../../hooks/useCalendarInfo";
import { ACCENT_SOLID, ACCENT_TEXT, accentClass } from "../../common/accentStyles";
import { SwitchKnob } from "./sheetParts";

const PROVIDER_NAMES = { outlook: "Microsoft", zoom: "Zoom", google: "Google" };

// One switch line inside the shared switches card.
const SwitchLine = ({ label, isOn, onToggle, focusRingClass }) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    onClick={onToggle}
    className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-[#1c2230] ${focusRingClass}`}
  >
    <span className="text-xs font-medium text-gray-900 dark:text-[#edeff4]">{label}</span>
    <SwitchKnob isOn={isOn} />
  </button>
);

// Where events come from: which calendars the search covers (every one by
// default — tracked as selectedCalendarKeys, null for "all", not a chip),
// whether cancelled or declined events show, and a way to connect more.
const CalendarsTab = ({
  sources,
  selectedCalendarKeys,
  onToggleCalendarKey,
  onOnlyCalendarKey,
  onClearCalendars,
  cancelledChip,
  declinedChip,
  toggleShowCancelled,
  toggleShowDeclined,
  onConnectCalendar,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="text-xs font-semibold text-gray-900 dark:text-[#edeff4]">
            {t("showEventsFrom")}
          </h4>
          {selectedCalendarKeys !== null && (
            <button
              type="button"
              onClick={onClearCalendars}
              className={`shrink-0 text-xs font-semibold rounded ${accentClass(ACCENT_TEXT, accentColor)} ${focusRingClass}`}
            >
              {t("selectAll")}
            </button>
          )}
        </div>

        <div className="rounded-xl border border-gray-200 dark:border-[#262d3b] divide-y divide-gray-100 dark:divide-[#232a38] overflow-hidden">
          {sources.map((source) => {
            const isChecked = selectedCalendarKeys === null || selectedCalendarKeys.has(source.key);
            const name = source.calendar
              ? getCalendarDisplayName(source.calendar, t)
              : PROVIDER_NAMES[source.provider] || PROVIDER_NAMES.google;
            const detail = [PROVIDER_NAMES[source.provider], source.email].filter(Boolean).join(" · ");

            return (
              <div
                key={source.key}
                className="flex items-center bg-white hover:bg-gray-50 dark:bg-[#171c28] dark:hover:bg-[#1c2230]"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  onClick={() => onToggleCalendarKey(source.key)}
                  className={`flex-1 min-w-0 flex items-center gap-3 pl-3 pr-2 py-2.5 text-left ${focusRingClass}`}
                >
                  <span
                    className={`shrink-0 w-[18px] h-[18px] rounded-md border flex items-center justify-center ${
                      isChecked
                        ? `border-transparent text-white ${accentClass(ACCENT_SOLID, accentColor)}`
                        : "border-gray-300 dark:border-[#3a4256]"
                    }`}
                  >
                    {isChecked && <CheckedIcon width={14} height={14} />}
                  </span>
                  <span
                    className="shrink-0 w-2 h-2 rounded-full"
                    style={{ backgroundColor: source.calendar?.backgroundColor || "#9CA3AF" }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-gray-900 dark:text-[#edeff4]">
                      {name}
                    </span>
                    <span className="block truncate text-[10px] text-gray-500 dark:text-[#8a93a6]">
                      {detail}
                    </span>
                  </span>
                </button>
                {sources.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onOnlyCalendarKey(source.key)}
                    aria-label={`${t("onlyCalendar")} · ${name}`}
                    className={`shrink-0 mr-2 px-2 py-1 rounded-md text-[11px] font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-[#a3abbd] dark:hover:text-white dark:hover:bg-white/5 ${focusRingClass}`}
                  >
                    {t("onlyCalendar")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-[#262d3b] divide-y divide-gray-100 dark:divide-[#232a38] overflow-hidden bg-white dark:bg-[#171c28]">
        <SwitchLine
          label={t("showCancelledEvents")}
          isOn={Boolean(cancelledChip)}
          onToggle={toggleShowCancelled}
          focusRingClass={focusRingClass}
        />
        <SwitchLine
          label={t("showDeclinedEvents")}
          isOn={!declinedChip}
          onToggle={toggleShowDeclined}
          focusRingClass={focusRingClass}
        />
      </div>

      {onConnectCalendar && (
        <button
          type="button"
          onClick={onConnectCalendar}
          className={`w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-dashed text-xs font-medium border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-[#3a4256] dark:text-[#c9ceda] dark:hover:bg-white/5 ${focusRingClass}`}
        >
          <PlusIcon width={14} height={14} />
          {t("connectAnotherCalendar")}
        </button>
      )}
    </div>
  );
};

export default CalendarsTab;
