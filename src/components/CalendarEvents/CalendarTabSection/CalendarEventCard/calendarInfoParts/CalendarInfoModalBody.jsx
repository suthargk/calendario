import ExternalLinkIcon from "../../../../../assets/icons/ExternalLinkIcon";
import OrganizerIcon from "../../../../../assets/icons/OrganizerIcon";
import ShieldIcon from "../../../../../assets/icons/ShieldIcon";
import CalendarIcon from "../../../../../assets/icons/CalendarIcon";
import InfoRow from "./InfoRow";

export const CalendarInfoModalBody = ({
  calendarName,
  providerFullLabel,
  ProviderIcon,
  accountEmail,
  colorNameKey,
  calendarColor,
  ownerName,
  roleLabelKey,
  t,
}) => {
  const colorSwatch = (
    <span
      className="h-2.5 w-2.5 rounded-full"
      style={{ backgroundColor: calendarColor }}
    />
  );

  return (
    <div className="space-y-3">
      <InfoRow
        icon={<CalendarIcon width={13} height={13} />}
        label={t("name")}
        value={calendarName}
      />
      <InfoRow
        icon={<ProviderIcon width={12} height={12} />}
        label={t("provider")}
        value={providerFullLabel}
      />
      {accountEmail && (
        <InfoRow
          icon={<ProviderIcon width={12} height={12} />}
          label={t("account")}
          value={accountEmail}
        />
      )}
      {colorNameKey && (
        <InfoRow
          icon={colorSwatch}
          label={t("color")}
          value={
            <span className="inline-flex items-center gap-1.5">
              {colorSwatch}
              {t(colorNameKey)}
            </span>
          }
        />
      )}
      {ownerName && (
        <InfoRow
          icon={<OrganizerIcon width={13} height={13} />}
          label={t("owner")}
          value={ownerName}
        />
      )}
      {roleLabelKey && (
        <InfoRow
          icon={<ShieldIcon width={13} height={13} />}
          label={t("permissions")}
          value={t(roleLabelKey)}
        />
      )}
    </div>
  );
};

export const CalendarInfoModalFooter = ({ openEventLink, provider, t }) => {
  return (
    <div className="p-3">
      <a
        href={openEventLink}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-xs text-gray-700 transition-colors duration-200 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-50 dark:hover:bg-slate-700"
      >
        <span>
          {t(
            provider === "outlook"
              ? "openInOutlookCalendar"
              : "openInGoogleCalendar",
          )}
        </span>
        <ExternalLinkIcon width={14} height={14} className="shrink-0" />
      </a>
    </div>
  );
};
