import NextChevron from "../../../assets/icons/NextChevron";
import AccountAvatar from "../../common/AccountAvatar";
import { isWritableCalendar } from "../calendarAccounts";
import { useCreateEvent } from "../CreateEventContext";
import { fill } from "../repeatLabels";
import SubHeader from "../parts/SubHeader";
import { RadioCard, SecondaryButton, SheetBody, SheetFooter } from "../parts/ui";

const PROVIDER_LABEL = { google: "Google", outlook: "Outlook" };

// Every connected calendar account, Google and Outlook alike — any number
// of each. Only shown when there's more than one to pick between (see
// MainView, which skips straight to Choose Calendar otherwise).
const CalendarAccountView = () => {
  const { form, go, back, t, calendarAccounts } = useCreateEvent();

  const accounts = calendarAccounts.filter((account) =>
    account.allCalendars.some(isWritableCalendar),
  );

  return (
    <>
      <SubHeader
        title={t("selectCalendarAccount")}
        subtitle={t("selectCalendarAccountHint")}
        centered
      />
      <SheetBody>
        <div role="radiogroup" aria-label={t("selectCalendarAccount")} className="space-y-1.5">
          {accounts.map((account) => {
            const count = account.allCalendars.length;
            return (
              <RadioCard
                key={account.key}
                selected={form.provider === account.provider && form.accountId === account.accountId}
                onSelect={() => go("calendar", { accountKey: account.key })}
                leading={
                  <AccountAvatar
                    profile={{ name: account.name, email: account.email, picture: account.picture }}
                    provider={account.provider}
                    size="sm"
                  />
                }
                title={account.name || PROVIDER_LABEL[account.provider]}
                subtitle={`${account.email ? `${account.email} · ` : ""}${fill(
                  t(count === 1 ? "calendarCountOne" : "calendarCount"),
                  { n: count },
                )}`}
                trailing={
                  <span aria-hidden="true" className="text-gray-400 dark:text-slate-500">
                    <NextChevron width={16} height={16} />
                  </span>
                }
              />
            );
          })}
        </div>
      </SheetBody>
      <SheetFooter>
        <SecondaryButton onClick={() => back()}>{t("cancel")}</SecondaryButton>
      </SheetFooter>
    </>
  );
};

export default CalendarAccountView;
