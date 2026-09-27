import { useState } from "react";

import OutlookIcon from "../../../assets/icons/OutlookIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import { createDefaultCustomRepeat, REPEAT_TYPES } from "../../../utils/eventRecurrence";
import { LAST_SELECTED_CALENDAR_KEY, setStorageValue } from "../../../store/services/storage";
import { isWritableCalendar, supportsAttachments } from "../calendarAccounts";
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

const PROVIDER_ICON = { google: GoogleIcon, outlook: OutlookIcon };

const CalendarRow = ({ calendar, provider, email, selected, onSelect, disabled, t }) => {
  const Icon = PROVIDER_ICON[provider];

  return (
    <RadioCard
      selected={selected}
      onSelect={onSelect}
      disabled={disabled}
      leading={
        <span className="relative shrink-0">
          <Icon width={22} height={22} />
          <span
            aria-hidden="true"
            style={{ backgroundColor: calendar.backgroundColor }}
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-gray-400 ring-2 ring-white dark:ring-slate-800"
          />
        </span>
      }
      title={
        calendar.primary && provider === "google"
          ? t("googleCalendar")
          : calendar.summaryOverride || calendar.summary
      }
      // Google's own calendar id already IS the account's email; Outlook's
      // primary calendar id is an opaque Graph identifier, not something
      // worth showing — the account email is what's actually meaningful.
      subtitle={calendar.primary ? email : null}
      trailing={disabled ? <Badge>{t("viewOnly")}</Badge> : null}
    />
  );
};

// One provider's calendars: the ones the user can create events on ("My
// calendars"), and — shown but unselectable, per the "View only" badge and
// note below — the ones they can only view, like a subscribed holiday
// calendar or a shared calendar someone else owns.
const CalendarView = ({ view }) => {
  const { form, setField, back, calendarAccounts, currentAccount, t } = useCreateEvent();
  const account =
    calendarAccounts.find((candidate) => candidate.key === view.accountKey) || currentAccount;
  const provider = account?.provider || form.provider;
  const allCalendars = account?.allCalendars || [];
  const myCalendars = allCalendars.filter(isWritableCalendar);
  const otherCalendars = allCalendars.filter((c) => !isWritableCalendar(c));
  const email = account?.email || "";
  const isCurrentAccount = !!account && account.key === currentAccount?.key;

  // Only pre-fill the current selection if we're looking at the account the
  // form is already on — landing on a different, not-yet-chosen account
  // should show nothing as selected until the user actually taps a row (a
  // pre-picked radio here would look like a choice the user never made).
  const [draftId, setDraftId] = useState(isCurrentAccount ? form.calendarId : null);

  return (
    <>
      <SubHeader
        title={t("selectCalendar")}
        subtitle={`${t(provider === "outlook" ? "outlookCalendar" : "googleCalendar")}${email ? ` · ${email}` : ""}`}
        centered
      />
      <SheetBody>
        {myCalendars.length > 0 && (
          <div>
            <SectionLabel>{t("myCalendars")}</SectionLabel>
            <div role="radiogroup" aria-label={t("myCalendars")} className="space-y-1.5">
              {myCalendars.map((calendar) => (
                <CalendarRow
                  key={calendar.id}
                  calendar={calendar}
                  provider={provider}
                  email={email}
                  selected={calendar.id === draftId}
                  onSelect={() => setDraftId(calendar.id)}
                  t={t}
                />
              ))}
            </div>
          </div>
        )}

        {otherCalendars.length > 0 && (
          <div>
            <SectionLabel>{t("otherCalendars")}</SectionLabel>
            <div className="space-y-1.5">
              {otherCalendars.map((calendar) => (
                <CalendarRow
                  key={calendar.id}
                  calendar={calendar}
                  provider={provider}
                  email={email}
                  selected={false}
                  onSelect={() => {}}
                  disabled
                  t={t}
                />
              ))}
            </div>
            <p className="mt-2 text-[11px] text-gray-500 dark:text-slate-400">
              {t("viewOnlyCalendarNote")}
            </p>
          </div>
        )}
      </SheetBody>
      <SheetFooter>
        <SecondaryButton onClick={() => back()}>{t("cancel")}</SecondaryButton>
        <PrimaryButton
          disabled={!draftId || !account}
          onClick={() => {
            // Switching accounts changes what's even possible (Outlook has no
            // Google Meet, its recurrence has no "after N occurrences", …),
            // so a genuine provider switch starts those pieces fresh rather
            // than carrying over a setting the new provider can't express.
            const switchedProvider = provider !== form.provider;
            const next = { provider, accountId: account.accountId };
            setField({
              calendarId: draftId,
              ...next,
              // Files picked for an account that can upload them don't
              // carry over to one that can't.
              ...(!supportsAttachments(next) && { attachments: [] }),
              ...(switchedProvider && {
                addMeet: false,
                addTeamsMeeting: false,
                repeat: {
                  type: REPEAT_TYPES.NONE,
                  custom: createDefaultCustomRepeat(form.startDate),
                },
              }),
            });
            setStorageValue(LAST_SELECTED_CALENDAR_KEY, {
              provider,
              accountId: account.accountId,
              calendarId: draftId,
            });
            back(2);
          }}
        >
          {t("done")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default CalendarView;
