import React from "react";
import { useTranslation } from "../../i18n";
import EventCardDetailItem from "../CalendarEvents/CalendarTabSection/CalendarEventCard/EventCardDetail/EventCardDetailItem";

const Reminder = ({ reminders, icon }) => {
  const { t } = useTranslation();

  if (!reminders) return null;

  return (
    <div>
      {(reminders.useDefault === false && reminders.overrides) ||
      reminders.useDefault ? (
        <EventCardDetailItem icon={icon}>
          <p className="text-sm dark:text-slate-50">
            {reminders?.overrides
              ? reminders?.overrides?.[0].minutes + " min"
              : "30 min"}{" "}
            <span className="text-gray-600 opacity-85 dark:opacity-100 dark:text-slate-400">
              {t("before")}
            </span>
          </p>
        </EventCardDetailItem>
      ) : null}
    </div>
  );
};

export default Reminder;
