import NextChevron from "../../../assets/icons/NextChevron";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import { useCreateEvent } from "../CreateEventContext";
import { fill } from "../repeatLabels";
import SubHeader from "../parts/SubHeader";
import { RadioCard, SecondaryButton, SheetBody, SheetFooter } from "../parts/ui";

const PROVIDER_ICON = { google: GoogleIcon, outlook: OutlookIcon };
const PROVIDER_LABEL = { google: "Google", outlook: "Outlook" };

// Only the connected accounts appear here — this app connects at most one
// Google and one Outlook account, so there's nothing to pick between until
// both are signed in (see MainView, which skips straight to Choose Calendar
// otherwise).
const CalendarAccountView = () => {
  const { form, go, back, t, googleAllCalendars, outlookAllCalendars, googleEmail, outlookEmail } =
    useCreateEvent();

  const accounts = [
    googleAllCalendars.length && {
      provider: "google",
      email: googleEmail,
      count: googleAllCalendars.length,
    },
    outlookAllCalendars.length && {
      provider: "outlook",
      email: outlookEmail,
      count: outlookAllCalendars.length,
    },
  ].filter(Boolean);

  return (
    <>
      <SubHeader
        title={t("selectCalendarAccount")}
        subtitle={t("selectCalendarAccountHint")}
        centered
      />
      <SheetBody>
        <div role="radiogroup" aria-label={t("selectCalendarAccount")} className="space-y-1.5">
          {accounts.map(({ provider, email, count }) => {
            const Icon = PROVIDER_ICON[provider];
            return (
              <RadioCard
                key={provider}
                selected={form.provider === provider}
                onSelect={() => go("calendar", { provider })}
                leading={<Icon width={26} height={26} />}
                title={PROVIDER_LABEL[provider]}
                subtitle={`${email ? `${email} · ` : ""}${fill(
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
