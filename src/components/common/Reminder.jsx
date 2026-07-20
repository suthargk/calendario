import React from "react";
import { useTranslation } from "../../i18n";
import EventCardDetailItem from "../CalendarEvents/CalendarTabSection/CalendarEventCard/EventCardDetail/EventCardDetailItem";

const Reminder = ({ reminders, icon }) => {
  const { t } = useTranslation();

  if (!reminders) return null;

  // An empty `overrides` array (e.g. an Outlook event with no reminder set,
  // normalized to `{ useDefault: false, overrides: [] }`) is truthy but has
  // nothing to index into — only a non-empty array means "a custom reminder
  // is configured".
  const hasOverride = reminders.overrides?.length > 0;
  if (!reminders.useDefault && !hasOverride) return null;

  return (
    <div>
      <EventCardDetailItem icon={icon}>
        <p className="text-sm dark:text-slate-50">
          {hasOverride ? reminders.overrides[0].minutes + " min" : "30 min"}{" "}
          <span className="text-gray-600 opacity-85 dark:opacity-100 dark:text-slate-400">
            {t("before")}
          </span>
        </p>
      </EventCardDetailItem>
    </div>
  );
};

export default Reminder;
