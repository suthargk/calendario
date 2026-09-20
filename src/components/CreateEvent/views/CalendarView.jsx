import { useState } from "react";

import GoogleIcon from "../../../assets/logo/GoogleIcon";
import { useCreateEvent } from "../CreateEventContext";
import SubHeader from "../parts/SubHeader";
import {
  Badge,
  PrimaryButton,
  RadioCard,
  SecondaryButton,
  SectionLabel,
  SheetBody,
  SheetFooter,
} from "../parts/ui";

const CalendarView = () => {
  const { form, setField, back, calendars, t } = useCreateEvent();
  const [draft, setDraft] = useState(form.calendarId);

  return (
    <>
      <SubHeader title={t("selectCalendar")} centered />
      <SheetBody>
        <div>
          <SectionLabel>{t("connectedCalendars")}</SectionLabel>
          <div role="radiogroup" aria-label={t("connectedCalendars")} className="space-y-1.5">
            {calendars.map((calendar) => (
              <RadioCard
                key={calendar.id}
                selected={calendar.id === draft}
                onSelect={() => setDraft(calendar.id)}
                leading={
                  <span className="relative shrink-0">
                    <GoogleIcon width={22} height={22} />
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: calendar.backgroundColor }}
                      className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-gray-400 ring-2 ring-white dark:ring-slate-800"
                    />
                  </span>
                }
                title={
                  calendar.primary
                    ? t("googleCalendar")
                    : calendar.summaryOverride || calendar.summary
                }
                subtitle={calendar.id}
                trailing={calendar.primary ? <Badge>{t("default")}</Badge> : null}
              />
            ))}
          </div>
        </div>
      </SheetBody>
      <SheetFooter>
        <SecondaryButton onClick={() => back()}>{t("cancel")}</SecondaryButton>
        <PrimaryButton
          onClick={() => {
            setField({ calendarId: draft });
            back();
          }}
        >
          {t("done")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default CalendarView;
