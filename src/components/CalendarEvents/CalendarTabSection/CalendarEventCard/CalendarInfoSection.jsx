import { useState } from "react";

import { useTranslation } from "../../../../i18n";
import AlertOverlay from "../../../common/AlertOverlay";
import {
  CalendarInfoModalBody,
  CalendarInfoModalFooter,
} from "./calendarInfoParts/CalendarInfoModalBody";
import CalendarInfoTrigger from "./calendarInfoParts/CalendarInfoTrigger";
import useCalendarInfoDetails from "./calendarInfoParts/useCalendarInfoDetails";

const CalendarInfoSection = ({ event }) => {
  const { t } = useTranslation();
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const details = useCalendarInfoDetails(event, t);

  if (!details) return null;

  const {
    provider,
    calendarName,
    providerShortLabel,
    providerFullLabel,
    ProviderIcon,
    calendarColor,
    colorNameKey,
    ownerName,
    roleLabelKey,
    openEventLink,
    accountEmail,
  } = details;

  return (
    <>
      <CalendarInfoTrigger
        onOpen={setIsInfoOpen}
        calendarName={calendarName}
        providerShortLabel={providerShortLabel}
        accountEmail={accountEmail}
        ProviderIcon={ProviderIcon}
        t={t}
      />

      <AlertOverlay
        isAlertOverlayOpen={isInfoOpen}
        setIsAlertOverlayOpen={setIsInfoOpen}
        title={t("calendarInformation")}
        showCloseButton
        body={
          <CalendarInfoModalBody
            calendarName={calendarName}
            providerFullLabel={providerFullLabel}
            ProviderIcon={ProviderIcon}
            accountEmail={accountEmail}
            colorNameKey={colorNameKey}
            calendarColor={calendarColor}
            ownerName={ownerName}
            roleLabelKey={roleLabelKey}
            t={t}
          />
        }
        footerAction={
          <CalendarInfoModalFooter
            openEventLink={openEventLink}
            provider={provider}
            t={t}
          />
        }
      />
    </>
  );
};

export default CalendarInfoSection;
