import React, { useState } from "react";

import { useSelector } from "react-redux";

import CalendarIcon from "../../../../assets/icons/CalendarIcon";
import ExternalLinkIcon from "../../../../assets/icons/ExternalLinkIcon";
import GoogleIcon from "../../../../assets/icons/GoogleIcon";
import NextChevron from "../../../../assets/icons/NextChevron";
import OrganizerIcon from "../../../../assets/icons/OrganizerIcon";
import OutlookIcon from "../../../../assets/icons/OutlookIcon";
import ShieldIcon from "../../../../assets/icons/ShieldIcon";
import useCalendarInfo, {
  getCalendarDisplayName,
} from "../../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../../i18n";
import { getColorNameKey } from "../../../../utils/colorName";
import AlertOverlay from "../../../common/AlertOverlay";

const ACCESS_ROLE_LABEL_KEYS = {
  owner: "roleOwner",
  writer: "roleEditor",
  reader: "roleViewer",
  freeBusyReader: "roleFreeBusy",
};

const InfoRow = ({ icon, label, value }) => (
  <div className="flex items-center gap-1 text-left">
    <span className="flex w-4 shrink-0 justify-center text-gray-500 dark:text-slate-400">
      {icon}
    </span>
    <span className="w-24 shrink-0 text-xs font-medium text-gray-700 dark:text-slate-300">
      {label}
    </span>
    <span className="min-w-0 flex-1 truncate text-xs text-gray-600 dark:text-slate-400">
      {value}
    </span>
  </div>
);

const CalendarInfoSection = ({ event }) => {
  const { t } = useTranslation();
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const provider = event.provider === "outlook" ? "outlook" : "google";
  // Passing "zoom" straight through when that's the real provider (rather
  // than collapsing it into the "google" default above) keeps useCalendarInfo
  // from misattributing a Zoom meeting to whichever calendar happens to be
  // the signed-in Google account's primary one.
  const calendar = useCalendarInfo(
    event.calendarId,
    event.provider === "zoom" ? "zoom" : provider,
  );
  const accountEmail = useSelector((state) =>
    provider === "outlook"
      ? state.outlookUser.profile?.email
      : state.user.profile?.email,
  );
  const accountName = useSelector((state) =>
    provider === "outlook"
      ? state.outlookUser.profile?.name
      : state.user.profile?.name,
  );

  // Zoom meetings have no calendar of their own to describe here (no
  // calendar list, no access role, no owner) — this panel only makes sense
  // for the two real calendar providers, and useCalendarInfo always returns
  // null for "zoom" (see its comment), so this also covers that case.
  if (event.provider === "zoom" || !calendar) return null;

  const calendarName = getCalendarDisplayName(calendar, t);
  const providerShortLabel = provider === "outlook" ? "Outlook" : "Google";
  const providerFullLabel =
    provider === "outlook" ? "Outlook Calendar" : "Google Calendar";
  const ProviderIcon = provider === "outlook" ? OutlookIcon : GoogleIcon;
  const calendarColor = calendar.backgroundColor || "#4285F4";
  const colorNameKey = getColorNameKey(calendarColor);
  // Google's calendarList has no owner field: the signed-in account is the
  // owner exactly when its accessRole says so. Outlook calendars carry
  // Graph's own `owner` (kept as `ownerName` by the normalizer).
  const ownerName =
    calendar.ownerName ||
    (calendar.accessRole === "owner" ? accountName : "") ||
    "";
  const roleLabelKey = ACCESS_ROLE_LABEL_KEYS[calendar.accessRole];
  const openEventLink =
    event.htmlLink ||
    (provider === "outlook"
      ? "https://outlook.live.com/calendar"
      : "https://calendar.google.com");

  const colorSwatch = (
    <span
      className="h-2.5 w-2.5 rounded-full"
      style={{ backgroundColor: calendarColor }}
    />
  );

  return (
    <>
      {/* -mx-2 wrapper bleeds to the same width as EventCardDetail's card */}
      <div className="-mx-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsInfoOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl bg-white p-3 text-left shadow transition-colors hover:bg-gray-50 dark:border dark:border-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600/60"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white dark:bg-blue-600">
            <CalendarIcon width={16} height={16} />
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-xs font-semibold text-gray-900 dark:text-slate-50">
              {t("calendar")}
            </span>
            <span className="block truncate text-xs font-light text-gray-700 dark:text-slate-200">
              {calendarName}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
              <ProviderIcon width={10} height={10} className="shrink-0" />
              <span className="min-w-0 truncate">
                {providerShortLabel}
                {accountEmail ? ` · ${accountEmail}` : ""}
              </span>
            </span>
          </span>
          <NextChevron className="w-2.5 h-2.5 shrink-0 text-gray-400 dark:text-slate-500" />
        </button>
      </div>

      <AlertOverlay
        isAlertOverlayOpen={isInfoOpen}
        setIsAlertOverlayOpen={setIsInfoOpen}
        title={t("calendarInformation")}
        showCloseButton
        body={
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
        }
        footerAction={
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
        }
      />
    </>
  );
};

export default CalendarInfoSection;
